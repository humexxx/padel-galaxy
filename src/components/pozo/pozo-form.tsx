import * as React from "react"
import { useNavigate } from "react-router"
import {
  ArrowLeftIcon,
  CheckIcon,
  PlusIcon,
  ShuffleIcon,
  Trash2Icon,
  UsersIcon,
  UsersRoundIcon,
  WandSparklesIcon,
  type LucideIcon,
} from "lucide-react"
import { doc, collection } from "firebase/firestore"
import { toast } from "sonner"

import { ActionBar } from "@/components/action-bar"
import { Button } from "@/components/ui/button"
import {
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import { Field, FieldDescription, FieldGroup, FieldLabel } from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Switch } from "@/components/ui/switch"
import { Separator } from "@/components/ui/separator"
import { Heading, Text } from "@/components/ui/typography"
import { GroupCombobox, type GroupSelection } from "@/components/pozo/group-combobox"
import { PlayerCombobox, type PlayerSelection } from "@/components/pozo/player-combobox"
import { useAuth } from "@/contexts/auth-context"
import { useGroups } from "@/hooks/use-groups"
import { usePlayers } from "@/hooks/use-players"
import { usePozos } from "@/hooks/use-pozos"
import { db } from "@/lib/firebase"
import {
  createGroup,
  findGroupByName,
  syncGroupParticipants,
} from "@/lib/groups"
import { createPlayer, findPlayerByName, normalizeName } from "@/lib/players"
import {
  computeTotalRounds,
  defaultMatchesPerPlayer,
  defaultMatchesPerTeam,
} from "@/lib/pozo/algorithms"
import { DEFAULT_CONFIG, createPozo, computeMatchDurationMin } from "@/lib/pozo/factory"
import { FORMAT_DESCRIPTIONS, FORMAT_LABELS } from "@/lib/pozo/format"
import { savePozo } from "@/lib/storage"
import { cn } from "@/lib/utils"
import type { PairingAlgorithm, PozoFormat } from "@/lib/pozo/types"

type AlgorithmOption = { value: PairingAlgorithm; label: string; description: string }

const ALGORITHM_OPTIONS: AlgorithmOption[] = [
  {
    value: "balanced",
    label: "Balanceado",
    description: "Empareja a los que ganan contra los que ganan para nivelar.",
  },
  {
    value: "random",
    label: "Aleatorio",
    description: "Siempre al azar — clásico pozo.",
  },
  {
    value: "snake",
    label: "Snake",
    description: "El más fuerte con el más débil. Equipos equilibrados.",
  },
]

// With fixed pairs the partner is settled, so only who-plays-whom is left
// to decide — "snake" (strong partner + weak partner) has nothing to do.
const PAIRS_ALGORITHM_OPTIONS: AlgorithmOption[] = [
  {
    value: "balanced",
    label: "Balanceado",
    description: "Las parejas que vienen ganando juegan entre sí.",
  },
  {
    value: "random",
    label: "Aleatorio",
    description: "Cruces al azar, sin repetir rival hasta jugar contra todas.",
  },
]

const FORMAT_OPTIONS: { value: PozoFormat; icon: LucideIcon }[] = [
  { value: "americano", icon: ShuffleIcon },
  { value: "parejas", icon: UsersRoundIcon },
]

const MIN_PLAYERS = 8
const MIN_COURTS = 2

function isFilled(s: PlayerSelection): boolean {
  return s.name.trim().length > 0
}

function emptySlot(): PlayerSelection {
  return { id: null, name: "" }
}

function defaultSlots(courts: number): PlayerSelection[] {
  const count = Math.max(MIN_PLAYERS, courts * 4)
  return Array.from({ length: count }, emptySlot)
}

export function PozoForm() {
  const navigate = useNavigate()
  const { user, isAdmin } = useAuth()
  const { players: roster } = usePlayers()
  const { groups: groupRoster } = useGroups()
  // Past pozos the current user organized — used to pre-sort the combobox
  // so people they've actually played with bubble to the top. For admins
  // the roster is the whole platform; without this hint they'd scroll
  // through everyone every time.
  const { pozos: myPozos } = usePozos()
  const [name, setName] = React.useState(() => {
    const d = new Date()
    return `Pozo ${d.toLocaleDateString("es-AR", { day: "2-digit", month: "short" })}`
  })
  const [groupSel, setGroupSel] = React.useState<GroupSelection>({ id: null, name: "" })
  const [format, setFormat] = React.useState<PozoFormat>("americano")
  const byPairs = format === "parejas"
  const [courts, setCourts] = React.useState<number>(DEFAULT_CONFIG.courts)
  const [slots, setSlots] = React.useState<PlayerSelection[]>(() =>
    defaultSlots(DEFAULT_CONFIG.courts),
  )
  const [matchesOverride, setMatchesOverride] = React.useState<number | null>(null)
  const [totalDurationMin, setTotalDurationMin] = React.useState<number>(DEFAULT_CONFIG.totalDurationMin)
  const [warmupMin, setWarmupMin] = React.useState<number>(DEFAULT_CONFIG.warmupMin)
  const [warmupIncluded, setWarmupIncluded] = React.useState<boolean>(
    DEFAULT_CONFIG.warmupIncludedInTotal ?? true,
  )
  const [algorithm, setAlgorithm] = React.useState<PairingAlgorithm>(DEFAULT_CONFIG.algorithm)
  const [allowRepeatPairs, setAllowRepeatPairs] = React.useState<boolean>(DEFAULT_CONFIG.allowRepeatPairs)
  // On by default for pairs (a real final), off for americano.
  const [finalRound, setFinalRound] = React.useState(false)
  const [submitting, setSubmitting] = React.useState(false)

  // In a pozo by pairs, slots 2k and 2k+1 are pair k. A pair counts once
  // both are filled; a half-filled pair is an error, an empty one is ignored.
  const pairs = React.useMemo(() => {
    const out: { index: number; a: PlayerSelection; b: PlayerSelection }[] = []
    for (let i = 0; i + 1 < slots.length; i += 2) {
      out.push({ index: i / 2, a: slots[i], b: slots[i + 1] })
    }
    return out
  }, [slots])
  const completePairs = React.useMemo(
    () => pairs.filter((p) => isFilled(p.a) && isFilled(p.b)),
    [pairs],
  )
  const halfPairs = React.useMemo(
    () => pairs.filter((p) => isFilled(p.a) !== isFilled(p.b)),
    [pairs],
  )
  // The players that go into the pozo, in order. Memoized so the dependent
  // derivations below don't recompute on unrelated re-renders.
  const filledSlots = React.useMemo(
    () =>
      byPairs
        ? completePairs.flatMap((p) => [p.a, p.b])
        : slots.filter((s) => s.name.trim().length > 0),
    [byPairs, completePairs, slots],
  )
  // IDs already chosen in other slots — passed to each combobox so users can't
  // pick the same person twice.
  const pickedIds = React.useMemo(() => {
    const ids = new Set<string>()
    for (const s of slots) if (s.id) ids.add(s.id)
    return ids
  }, [slots])

  // Player ids the user has invited into past pozos. The combobox uses
  // this as a "recents" hint to render those players above the rest of
  // the platform roster. Owner-filtered (subscribeUserPozos returns my
  // pozos for non-superadmins; for superadmins it returns everyone's,
  // which still works since "recent" then means "people I've seen play").
  const recentPlayerIds = React.useMemo(() => {
    const ids = new Set<string>()
    for (const p of myPozos) {
      for (const player of p.players) ids.add(player.id)
    }
    return ids
  }, [myPozos])

  // Use the expected-when-full count (courts × 4) until the form has real
  // players filled in — otherwise the default shows 0 on the empty form.
  const effectivePlayerCount = filledSlots.length || courts * 4
  const defaultMatches = byPairs
    ? defaultMatchesPerTeam(effectivePlayerCount / 2, courts)
    : defaultMatchesPerPlayer(effectivePlayerCount, courts)
  const matchesPerPlayer = matchesOverride ?? defaultMatches
  const totalRounds = computeTotalRounds(filledSlots.length, courts, matchesPerPlayer, finalRound)
  const matchDurationMin = computeMatchDurationMin(
    { ...DEFAULT_CONFIG, format, totalDurationMin, warmupMin, warmupIncludedInTotal: warmupIncluded, courts, matchesPerPlayer, algorithm, allowRepeatPairs, finalRound },
    totalRounds,
  )

  // Validate the form on each render but memoize so we only re-validate when
  // an actual input changes (instead of every keystroke in any sibling field).
  const algorithmOptions = byPairs ? PAIRS_ALGORITHM_OPTIONS : ALGORITHM_OPTIONS

  const errors = React.useMemo(() => {
    const out: string[] = []
    if (byPairs) {
      for (const p of halfPairs) out.push(`A la pareja ${p.index + 1} le falta un jugador.`)
      if (completePairs.length < MIN_PLAYERS / 2)
        out.push(`Necesitás al menos ${MIN_PLAYERS / 2} parejas.`)
      if (completePairs.length < courts * 2)
        out.push(`Para ${courts} canchas necesitás al menos ${courts * 2} parejas.`)
    } else {
      if (filledSlots.length < MIN_PLAYERS)
        out.push(`Necesitás al menos ${MIN_PLAYERS} jugadores.`)
      if (filledSlots.length < courts * 4)
        out.push(`Para ${courts} canchas necesitás al menos ${courts * 4} jugadores.`)
    }
    const normalizedNames = filledSlots.map((s) => normalizeName(s.name))
    if (new Set(normalizedNames).size !== normalizedNames.length)
      out.push("Hay nombres de jugadores repetidos.")
    if (matchesPerPlayer < 1)
      out.push("La cantidad de partidos debe ser al menos 1.")
    if (warmupIncluded && warmupMin >= totalDurationMin)
      out.push("La duración total debe ser mayor al tiempo de calentamiento.")
    return out
  }, [
    byPairs,
    halfPairs,
    completePairs,
    filledSlots,
    courts,
    matchesPerPlayer,
    warmupIncluded,
    warmupMin,
    totalDurationMin,
  ])

  function setCourtsAndAdjustPlayers(newCourts: number) {
    setCourts(newCourts)
    const minSlots = newCourts * 4
    setSlots((curr) => {
      if (curr.length >= minSlots) return curr
      return [
        ...curr,
        ...Array.from({ length: minSlots - curr.length }, emptySlot),
      ]
    })
  }

  function addSlot() {
    setSlots((curr) => [...curr, emptySlot()])
  }

  function addPair() {
    setSlots((curr) => [...curr, emptySlot(), emptySlot()])
  }

  function removeSlot(index: number) {
    setSlots((curr) => curr.filter((_, i) => i !== index))
  }

  function removePair(pairIndex: number) {
    setSlots((curr) => curr.filter((_, i) => Math.floor(i / 2) !== pairIndex))
  }

  function changeFormat(next: PozoFormat) {
    setFormat(next)
    // The default match count means something else per format.
    setMatchesOverride(null)
    setFinalRound(next === "parejas")
    if (next === "parejas") {
      if (algorithm === "snake") setAlgorithm("balanced")
      // Pairs need an even number of slots.
      setSlots((curr) => (curr.length % 2 === 0 ? curr : [...curr, emptySlot()]))
    }
  }

  function updateSlot(index: number, next: PlayerSelection) {
    setSlots((curr) => curr.map((s, i) => (i === index ? next : s)))
  }

  /**
   * Admin shortcut: fill any empty slots with placeholder names. If the
   * generated name matches a player that already exists in the roster, link
   * to that player's id so the slot is rendered as "existing" (no NUEVO
   * badge). Idempotent on already-filled slots.
   */
  function autoFillPlayers() {
    setSlots((curr) => {
      const usedLower = new Set(
        curr
          .map((s) => normalizeName(s.name))
          .filter((n) => n.length > 0),
      )
      let counter = 1
      return curr.map((slot) => {
        if (slot.name.trim().length > 0) return slot
        let candidate = `Test ${counter++}`
        while (usedLower.has(normalizeName(candidate))) {
          candidate = `Test ${counter++}`
        }
        usedLower.add(normalizeName(candidate))
        // If "Test N" is already a saved player in this owner's roster,
        // reuse its id so the form treats the slot as a normal pick (no
        // NUEVO badge, no second createPlayer at submit time).
        const existing = findPlayerByName(roster, candidate)
        if (existing) return { id: existing.id, name: existing.name }
        return { id: null, name: candidate }
      })
    })
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (errors.length > 0) {
      toast.error(errors[0])
      return
    }
    if (!user) {
      toast.error("Tenés que iniciar sesión")
      return
    }
    setSubmitting(true)
    try {
      // Resolve the group (optional). Empty → no group. Existing pick →
      // reuse id. Typed-new but already-exists by normalized name → reuse.
      // Otherwise create fresh.
      let groupId: string | undefined = groupSel.id ?? undefined
      if (!groupId && groupSel.name.trim()) {
        const existingGroup = findGroupByName(groupRoster, groupSel.name)
        if (existingGroup) {
          groupId = existingGroup.id
        } else {
          const newGroupId = doc(collection(db, "groups")).id
          await createGroup({ id: newGroupId, ownerId: user.uid, name: groupSel.name })
          groupId = newGroupId
        }
      }

      // Resolve every slot to a real Firestore player id, either by reusing
      // an existing record (matched by id OR by normalized name fallback)
      // or by creating a fresh player document on the fly.
      // A typed (not picked) name only reuses a player from *your* roster:
      // the full roster spans every organizer, and another club's "Juan
      // Pérez" would carry his account and stats into this pozo.
      const ownRoster = roster.filter((r) => r.ownerId === user.uid)
      const resolved = await Promise.all(
        filledSlots.map(async (slot) => {
          if (slot.id) return { id: slot.id, name: slot.name.trim() }
          const existing = findPlayerByName(ownRoster, slot.name)
          if (existing) return { id: existing.id, name: existing.name }
          const newId = doc(collection(db, "players")).id
          await createPlayer({ id: newId, ownerId: user.uid, name: slot.name })
          return { id: newId, name: slot.name.trim() }
        }),
      )

      // Look up linkedUid for each resolved player so participants can
      // discover this pozo via `where('linkedUids', 'array-contains', uid)`.
      // The roster is already loaded into local state — no extra Firestore
      // reads — but new players created during this submit (above) won't
      // be linked to any account yet, which is fine (their uid will be
      // null in the lookup).
      const rosterById = new Map(roster.map((r) => [r.id, r]))
      const linkedUids = resolved
        .map((p) => rosterById.get(p.id)?.linkedUid)
        .filter((u): u is string => typeof u === "string" && u.length > 0)

      const teams = byPairs
        ? Array.from({ length: resolved.length / 2 }, (_, k) => ({
            playerA: resolved[2 * k].id,
            playerB: resolved[2 * k + 1].id,
          }))
        : undefined

      const pozo = createPozo({
        name,
        players: resolved,
        teams,
        ownerId: user.uid,
        groupId,
        linkedUids,
        config: {
          format,
          courts,
          matchesPerPlayer,
          totalDurationMin,
          warmupMin,
          warmupIncludedInTotal: warmupIncluded,
          algorithm,
          allowRepeatPairs,
          finalRound,
        },
      })
      await savePozo(pozo)
      // Denormalize this pozo's linked participants onto the group so
      // clientes can read the group doc via the participant rule branch.
      // Errors here aren't fatal — the pozo is already saved, the worst
      // outcome is that the cliente doesn't see the group in their /pozos
      // > Grupos tab until the next pozo save re-runs the sync.
      if (groupId && pozo.linkedUids && pozo.linkedUids.length > 0) {
        try {
          await syncGroupParticipants(groupId, pozo.linkedUids)
        } catch (err) {
          console.error("syncGroupParticipants failed (non-fatal):", err)
        }
      }
      navigate(`/pozos/${pozo.id}`)
    } catch (err) {
      console.error("Error creating pozo:", err)
      toast.error("No se pudo guardar el pozo")
      setSubmitting(false)
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      <div className="flex items-center gap-2">
        <Button type="button" variant="ghost" size="icon" onClick={() => navigate(-1)} aria-label="Volver">
          <ArrowLeftIcon className="size-4" />
        </Button>
        <div>
          <Heading level="h1">Nuevo pozo</Heading>
          <Text variant="muted">Configurá los detalles y empezá a jugar.</Text>
        </div>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Detalles</CardTitle>
          <CardDescription>Información básica del pozo.</CardDescription>
        </CardHeader>
        <CardContent>
          <FieldGroup>
            <Field>
              <FieldLabel>Formato</FieldLabel>
              <RadioGroup
                value={format}
                onValueChange={(v) => v && changeFormat(v as PozoFormat)}
                className="grid grid-cols-2 gap-3"
                disabled={submitting}
              >
                {FORMAT_OPTIONS.map((o) => (
                  <FormatCard
                    key={o.value}
                    value={o.value}
                    icon={o.icon}
                    selected={format === o.value}
                  />
                ))}
              </RadioGroup>
            </Field>
            <Field>
              <FieldLabel htmlFor="name">Nombre</FieldLabel>
              <Input
                id="name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Pozo del finde"
                required
              />
            </Field>
            <Field>
              <FieldLabel>Grupo (opcional)</FieldLabel>
              <GroupCombobox
                value={groupSel}
                onChange={setGroupSel}
                groups={groupRoster}
                label="Grupo del pozo"
                disabled={submitting}
              />
              <FieldDescription>
                Los pozos del mismo grupo comparten estadísticas. Lo podés
                cambiar después desde el detalle del pozo.
              </FieldDescription>
            </Field>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field>
                <FieldLabel htmlFor="courts">Cantidad de canchas</FieldLabel>
                <Input
                  id="courts"
                  type="number"
                  min={MIN_COURTS}
                  max={8}
                  inputMode="numeric"
                  value={courts}
                  onChange={(e) =>
                    setCourtsAndAdjustPlayers(
                      Math.max(MIN_COURTS, Number(e.target.value) || MIN_COURTS),
                    )
                  }
                />
              </Field>
              <Field>
                <FieldLabel htmlFor="matches">
                  {byPairs ? "Partidos por pareja" : "Partidos por jugador"}
                </FieldLabel>
                <Input
                  id="matches"
                  type="number"
                  min={1}
                  max={50}
                  inputMode="numeric"
                  value={matchesPerPlayer}
                  onChange={(e) =>
                    setMatchesOverride(Math.max(1, Number(e.target.value) || 1))
                  }
                />
                <FieldDescription>
                  Default: <code className="font-mono">{defaultMatches}</code>{" "}
                  {byPairs ? "(cada pareja contra cada pareja)." : "(cada uno juega con cada uno)."}
                </FieldDescription>
              </Field>
            </div>
          </FieldGroup>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>{byPairs ? "Parejas" : "Jugadores"}</CardTitle>
          <CardDescription>
            {byPairs
              ? `${completePairs.length} parejas · necesitás ${courts * 2} para llenar las canchas`
              : `${filledSlots.length} jugadores · necesitás ${courts * 4} para llenar las canchas`}
          </CardDescription>
          {isAdmin && (
            <CardAction>
              <Button
                type="button"
                size="sm"
                variant="ghost"
                onClick={autoFillPlayers}
                title="Rellenar slots vacíos con nombres de prueba (admin)"
              >
                <WandSparklesIcon className="size-4" />
                <span className="hidden sm:inline">Auto-rellenar</span>
              </Button>
            </CardAction>
          )}
        </CardHeader>
        <CardContent>
          {byPairs ? (
            <>
              <div className="grid gap-3 sm:grid-cols-2">
                {pairs.map((pair) => (
                  <div key={pair.index} className="rounded-xl border bg-card p-3">
                    <div className="mb-2 flex items-center justify-between gap-2">
                      <p className="text-sm font-medium">Pareja {pair.index + 1}</p>
                      <Button
                        type="button"
                        size="icon"
                        variant="ghost"
                        className="-my-1 -mr-1 size-9 sm:size-8"
                        onClick={() => removePair(pair.index)}
                        aria-label={`Quitar pareja ${pair.index + 1}`}
                        disabled={slots.length <= MIN_PLAYERS || submitting}
                      >
                        <Trash2Icon className="size-4" />
                      </Button>
                    </div>
                    <div className="grid gap-2">
                      {[0, 1].map((j) => {
                        const i = pair.index * 2 + j
                        const slot = slots[i]
                        const exclude = slot.id && pickedIds.has(slot.id)
                          ? new Set([...pickedIds].filter((id) => id !== slot.id))
                          : pickedIds
                        return (
                          <PlayerCombobox
                            key={i}
                            ownerId={user?.uid}
                            value={slot}
                            onChange={(next) => updateSlot(i, next)}
                            players={roster}
                            recentIds={recentPlayerIds}
                            excludeIds={exclude}
                            placeholder={`Jugador ${j + 1}`}
                            label={`Pareja ${pair.index + 1}, jugador ${j + 1}`}
                            disabled={submitting}
                          />
                        )
                      })}
                    </div>
                  </div>
                ))}
              </div>
              <Button
                type="button"
                variant="outline"
                onClick={addPair}
                className="mt-3 w-full"
              >
                <PlusIcon className="size-4" />
                Agregar pareja
              </Button>
            </>
          ) : (
            <>
              <div className="grid gap-2 sm:grid-cols-2">
                {slots.map((slot, i) => {
                  // Exclude IDs picked in OTHER slots, but allow the current
                  // slot's own id to remain pickable. We re-use the parent
                  // `pickedIds` Set and just delete this slot's id locally if
                  // present — the cost is O(1) vs `new Set(pickedIds)` per slot
                  // per render (was N×M with empty pozos).
                  const exclude = slot.id && pickedIds.has(slot.id)
                    ? new Set([...pickedIds].filter((id) => id !== slot.id))
                    : pickedIds
                  return (
                    <div key={i} className="flex items-center gap-2">
                      <span className="flex size-7 shrink-0 items-center justify-center rounded-md bg-muted text-xs font-medium tabular-nums text-muted-foreground">
                        {i + 1}
                      </span>
                      <div className="flex-1">
                        <PlayerCombobox
                          ownerId={user?.uid}
                          value={slot}
                          onChange={(next) => updateSlot(i, next)}
                          players={roster}
                          recentIds={recentPlayerIds}
                          excludeIds={exclude}
                          placeholder={`Jugador ${i + 1}`}
                          label={`Jugador ${i + 1}`}
                          disabled={submitting}
                        />
                      </div>
                      <Button
                        type="button"
                        size="icon"
                        variant="ghost"
                        className="size-11 sm:size-9"
                        onClick={() => removeSlot(i)}
                        aria-label={`Quitar jugador ${i + 1}`}
                        disabled={slots.length <= MIN_PLAYERS || submitting}
                      >
                        <Trash2Icon className="size-4" />
                      </Button>
                    </div>
                  )
                })}
              </div>
              <Button
                type="button"
                variant="outline"
                onClick={addSlot}
                className="mt-3 w-full"
              >
                <PlusIcon className="size-4" />
                Agregar jugador
              </Button>
            </>
          )}
          <p className="mt-3 flex items-center gap-2 text-xs text-muted-foreground">
            <UsersIcon className="size-3.5 shrink-0" />
            {byPairs
              ? `Mínimo ${MIN_PLAYERS / 2} parejas. Cada pareja juega junta todo el pozo y los resultados cuentan para los dos.`
              : `Mínimo ${MIN_PLAYERS} jugadores. Buscalos en el roster o creá uno nuevo escribiendo el nombre. Los resultados quedan vinculados a cada persona.`}
          </p>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Tiempo</CardTitle>
          <CardDescription>El tiempo por partido se calcula automáticamente.</CardDescription>
        </CardHeader>
        <CardContent>
          <FieldGroup>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field>
                <FieldLabel htmlFor="duration">Duración total (min)</FieldLabel>
                <Input
                  id="duration"
                  type="number"
                  min={15}
                  max={480}
                  inputMode="numeric"
                  value={totalDurationMin}
                  onChange={(e) => setTotalDurationMin(Math.max(15, Number(e.target.value) || 15))}
                />
              </Field>
              <Field>
                <FieldLabel htmlFor="warmup">Calentamiento (min)</FieldLabel>
                <Input
                  id="warmup"
                  type="number"
                  min={0}
                  max={60}
                  inputMode="numeric"
                  value={warmupMin}
                  onChange={(e) => setWarmupMin(Math.max(0, Number(e.target.value) || 0))}
                />
              </Field>
            </div>
            <div className="flex items-start justify-between gap-4">
              <div className="space-y-0.5">
                <Label htmlFor="warmup-included">Calentamiento incluido en el tiempo total</Label>
                <p className="text-xs text-muted-foreground">
                  {warmupIncluded
                    ? `El calentamiento ocupa los primeros ${warmupMin} min de los ${totalDurationMin} min totales.`
                    : `El calentamiento se agrega aparte (${warmupMin + totalDurationMin} min en total).`}
                </p>
              </div>
              <Switch
                id="warmup-included"
                checked={warmupIncluded}
                onCheckedChange={setWarmupIncluded}
              />
            </div>
            <div className="rounded-lg bg-muted/60 p-4 text-sm">
              <p className="text-muted-foreground">Tiempo estimado por partido</p>
              {totalRounds > 0 ? (
                <>
                  <p className="mt-1 text-2xl font-bold tabular-nums">
                    {matchDurationMin.toFixed(1)} min
                  </p>
                  <p className="mt-1 text-xs text-muted-foreground">
                    {totalRounds} {totalRounds === 1 ? "ronda" : "rondas"}
                    {finalRound ? " (con la final)" : ""} ·{" "}
                    {totalRounds * courts}{" "}
                    {totalRounds * courts === 1 ? "partido" : "partidos"} totales
                  </p>
                </>
              ) : (
                <p className="mt-1 text-xs text-muted-foreground">
                  Cargá jugadores arriba para ver cuánto dura cada partido.
                </p>
              )}
            </div>
          </FieldGroup>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>{byPairs ? "Cruces" : "Emparejamientos"}</CardTitle>
          <CardDescription>
            {byPairs
              ? "Contra quién juega cada pareja en cada ronda."
              : "Cómo se arman los partidos siguientes."}
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="space-y-2">
            <Label>Algoritmo</Label>
            <Select
              value={algorithm}
              onValueChange={(v) => {
                if (v) setAlgorithm(v as PairingAlgorithm)
              }}
            >
              <SelectTrigger className="w-full">
                <SelectValue>
                  {(value) =>
                    algorithmOptions.find((o) => o.value === value)?.label ?? "Elegir…"
                  }
                </SelectValue>
              </SelectTrigger>
              <SelectContent>
                {algorithmOptions.map((o) => (
                  <SelectItem key={o.value} value={o.value}>
                    {o.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <p className="text-xs text-muted-foreground">
              {algorithmOptions.find((o) => o.value === algorithm)?.description}
            </p>
          </div>
          <Separator />
          <div className="flex items-start justify-between gap-4">
            <div className="space-y-0.5">
              <Label htmlFor="final-round">Ronda final</Label>
              <p className="text-xs text-muted-foreground">
                {byPairs
                  ? "Una ronda más al terminar: 1° contra 2° por el título, 3° contra 4° por el tercer puesto. La final define los primeros puestos."
                  : "Una ronda más al terminar con los mejores juntos: los 4 primeros de la tabla en la cancha 1 (1° y 4° contra 2° y 3°), los 4 siguientes en la cancha 2. Los games suman como siempre."}
              </p>
            </div>
            <Switch id="final-round" checked={finalRound} onCheckedChange={setFinalRound} />
          </div>
          {!byPairs && (
            <>
              <Separator />
              <div className="flex items-start justify-between gap-4">
                <div className="space-y-0.5">
                  <Label htmlFor="repeat">Repetir parejas</Label>
                  <p className="text-xs text-muted-foreground">
                    Si está apagado, el algoritmo intenta que nadie repita compañero/a.
                  </p>
                </div>
                <Switch id="repeat" checked={allowRepeatPairs} onCheckedChange={setAllowRepeatPairs} />
              </div>
            </>
          )}
        </CardContent>
      </Card>

      {errors.length > 0 && (
        <ul className="rounded-2xl bg-destructive/10 px-4 py-3 text-sm text-destructive">
          {errors.map((e, i) => (
            <li key={i}>{e}</li>
          ))}
        </ul>
      )}

      <ActionBar>
        {/* The back arrow up top already cancels; on a phone the bar keeps
            only the one action that finishes the form. */}
        <Button
          type="button"
          variant="outline"
          onClick={() => navigate(-1)}
          className="hidden sm:inline-flex"
        >
          Cancelar
        </Button>
        <Button type="submit" disabled={errors.length > 0 || submitting}>
          {submitting ? "Creando…" : "Crear pozo"}
        </Button>
      </ActionBar>
    </form>
  )
}

function FormatCard({
  value,
  icon: Icon,
  selected,
}: {
  value: PozoFormat
  icon: LucideIcon
  selected: boolean
}) {
  return (
    <Label
      htmlFor={`format-${value}`}
      className={cn(
        "relative flex h-full cursor-pointer flex-col items-start gap-2 rounded-xl border-2 p-3 transition-all sm:p-4",
        "hover:border-primary/40",
        selected ? "border-primary bg-primary/5 shadow-sm" : "border-border bg-card",
      )}
    >
      <RadioGroupItem id={`format-${value}`} value={value} className="sr-only" />
      {selected && (
        <span
          aria-hidden
          className="absolute right-2.5 top-2.5 flex size-5 items-center justify-center rounded-full bg-primary text-primary-foreground"
        >
          <CheckIcon className="size-3" strokeWidth={3} />
        </span>
      )}
      <Icon className={cn("size-5", selected ? "text-primary" : "text-muted-foreground")} />
      <span className="space-y-0.5">
        <span className="block text-sm font-semibold">{FORMAT_LABELS[value]}</span>
        <span className="block text-xs font-normal leading-snug text-muted-foreground">
          {FORMAT_DESCRIPTIONS[value]}
        </span>
      </span>
    </Label>
  )
}
