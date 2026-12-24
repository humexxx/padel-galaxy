import * as React from "react"
import { useBlocker, useNavigate } from "react-router"
import { toast } from "sonner"

import { MoreVertIcon, WandStarsIcon } from "@/components/icons"
import { AdvancedOptions } from "@/components/pozo/form/advanced-options"
import { ChosenPlayers } from "@/components/pozo/form/chosen-players"
import { lastLineup } from "@/components/pozo/form/last-lineup"
import { MatchSettings } from "@/components/pozo/form/match-settings"
import { ModePicker } from "@/components/pozo/form/mode-picker"
import { PlayerPicker } from "@/components/pozo/form/player-picker"
import { saveNewPozo } from "@/components/pozo/form/save-pozo"
import { isFilled } from "@/components/pozo/form/slots"
import {
  pickerHint,
  playersSummary,
  progress,
  scheduleSummary,
} from "@/components/pozo/form/summary"
import {
  MAX_COURTS,
  MIN_COURTS,
  usePozoForm,
  type PozoIssue,
} from "@/components/pozo/form/use-pozo-form"
import { GroupCombobox } from "@/components/pozo/group-combobox"
import { StepButton } from "@/components/pozo/step-button"
import { usePozoSearch } from "@/components/pozo/use-pozo-search"
import { ActionBar } from "@/components/shell/action-bar"
import { PageHeader } from "@/components/shell/page-header"
import { Button } from "@/components/ui/button"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { List, ListRow, ListSection } from "@/components/ui/list"
import { ResponsiveConfirm } from "@/components/ui/responsive-confirm"
import { Spinner } from "@/components/ui/spinner"
import { Stepper } from "@/components/ui/stepper"
import { TextField } from "@/components/ui/text-field"
import { useAuth } from "@/contexts/auth-context"
import { useGroups } from "@/hooks/use-groups"
import { useIsMobile } from "@/hooks/use-media-query"
import { usePlayers } from "@/hooks/use-players"
import { usePozos } from "@/hooks/use-pozos"
import { scrollBehavior } from "@/lib/motion"
import { ACTION_TOAST_MS } from "@/lib/toast"
import { cn } from "@/lib/utils"

/** On phones "Listo" is right in front of "Crear pozo", and nobody has seen
 *  the rest of the form yet: not even a slow second tap may go through. */
const PICKER_CLOSED_MS = 1100

const UNDO_TOAST = "pozo-players"
const FIX_TOAST = "pozo-issue"

/** The bar already says what is wrong. */
const HOW_TO_FIX = {
  repeated: "Cargá a uno con el apellido para distinguirlos",
  time: "Sumá duración o bajá el calentamiento",
}

export function PozoForm() {
  const navigate = useNavigate()
  const isMobile = useIsMobile()
  const { user, isAdmin } = useAuth()
  const { players, hydrated } = usePlayers()
  const { groups } = useGroups()
  const { pozos, hydrated: pozosHydrated } = usePozos()
  const form = usePozoForm()
  const { byPairs, chosen, config, issue } = form

  const formId = React.useId()
  const statusId = React.useId()
  const nameRef = React.useRef<HTMLInputElement>(null)
  const search = usePozoSearch()
  const [picking, setPicking] = React.useState(false)
  const [timesPicked, setTimesPicked] = React.useState(0)
  const [submitting, setSubmitting] = React.useState(false)
  const [nameMissing, setNameMissing] = React.useState(false)

  // Eight people to choose again after a swipe back that wasn't meant.
  const blocker = useBlocker(chosen.length > 0 && !submitting)

  // People from past pozos, the latest one's first. An admin's roster is the
  // whole platform: without this they would scroll through everyone.
  const recentIds = React.useMemo(
    () => new Set(pozos.flatMap((p) => p.players.map((player) => player.id))),
    [pozos],
  )
  const roster = { players, recentIds, ownerId: user?.uid }

  React.useEffect(() => () => void toast.dismiss(UNDO_TOAST), [])
  // Gone as soon as there is something else to fix, or nothing.
  React.useEffect(() => () => void toast.dismiss(FIX_TOAST), [issue?.field])

  function openPicker(open: boolean) {
    setPicking(open)
    if (open) toast.dismiss(UNDO_TOAST)
    else setTimesPicked((n) => n + 1)
  }

  /** For what fills the list in one tap: one more tap undoes it. */
  function offerUndo(message: string) {
    toast(message, {
      id: UNDO_TOAST,
      duration: ACTION_TOAST_MS,
      action: { label: "Deshacer", onClick: form.restorePlayers },
    })
  }

  /** Says what is missing and leaves the user in front of it. */
  function goTo({ field }: PozoIssue, formElement: HTMLFormElement) {
    // It comes up over the lower half of the form.
    toast.dismiss(UNDO_TOAST)
    if (field === "players") {
      openPicker(true)
    } else if (field === "name") {
      setNameMissing(true)
      nameRef.current?.focus()
      // The browser stops at the field, with what is wrong still out of sight.
      nameRef.current?.scrollIntoView({ block: "center" })
    } else {
      toast(HOW_TO_FIX[field], { id: FIX_TOAST })
      const place = formElement.querySelector(`[data-issue="${field}"]`)?.closest("li, section")
      place?.scrollIntoView({ block: "center", behavior: scrollBehavior() })
      place?.querySelector<HTMLElement>("button:enabled")?.focus({ preventScroll: true })
    }
  }

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    if (submitting) return
    if (issue) {
      goTo(issue, e.currentTarget)
      return
    }
    if (!user) {
      toast.error("Tenés que iniciar sesión")
      return
    }
    setSubmitting(true)
    try {
      const id = await saveNewPozo(
        { name: form.name, group: form.group, players: form.playing, config },
        { ownerId: user.uid, roster: players, groups },
      )
      // Going back from the pozo leads to the list, not to this form again.
      navigate(`/pozos/${id}`, { replace: true })
    } catch (err) {
      console.error("Error creating pozo:", err)
      toast.error("No se pudo guardar el pozo")
      setSubmitting(false)
    }
  }

  const status = (
    <div id={statusId} aria-live="polite" className="text-center text-sm sm:text-left">
      <p
        className={cn("font-medium", issue && issue.field !== "players" && "text-destructive")}
      >
        {issue ? issue.message : playersSummary(form)}
      </p>
      <p className="text-muted-foreground">{scheduleSummary(form)}</p>
    </div>
  )
  const submit = (
    <StepButton
      type="submit"
      step={isMobile && timesPicked > 0 ? `picked ${timesPicked}` : undefined}
      settleMs={PICKER_CLOSED_MS}
      form={formId}
      size={isMobile ? "lg" : "default"}
      variant={issue ? "secondary" : "default"}
      aria-describedby={statusId}
      disabled={submitting}
    >
      {submitting && <Spinner />}
      {submitting ? "Creando…" : "Crear pozo"}
    </StepButton>
  )

  return (
    <>
      <PageHeader
        title="Nuevo pozo"
        back="/pozos"
        search={search}
        actions={
          <>
            {!isMobile && submit}
            {isAdmin && (
              <DropdownMenu>
                <DropdownMenuTrigger
                  render={<Button variant="ghost" size="icon" aria-label="Más opciones" />}
                >
                  <MoreVertIcon />
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" className="w-max max-w-(--available-width)">
                  <DropdownMenuItem
                    onClick={() => {
                      form.fillWithTestPlayers(players)
                      offerUndo("Jugadores de prueba agregados")
                    }}
                  >
                    <WandStarsIcon />
                    Completar con jugadores de prueba
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            )}
          </>
        }
      />

      <form id={formId} onSubmit={handleSubmit} noValidate className="@container">
        <div className="grid grid-cols-1 items-start gap-6 @2xl:grid-cols-[minmax(0,1fr)_20rem] @4xl:grid-cols-[minmax(0,1fr)_22rem]">
          <div inert={submitting} className="space-y-6">
            <ModePicker value={byPairs ? "parejas" : "americano"} onChange={form.changeFormat} />
            <List>
              <ListRow
                title="Canchas"
                action={
                  <Stepper
                    label="Canchas"
                    value={config.courts}
                    onChange={form.setCourts}
                    min={MIN_COURTS}
                    max={MAX_COURTS}
                    className="[&_output]:w-18"
                  />
                }
              />
            </List>
            <ListSection
              title={byPairs ? "Parejas" : "Jugadores"}
              action={<span className="text-sm text-muted-foreground">{progress(form)}</span>}
            >
              <ChosenPlayers
                form={form}
                roster={roster}
                onAdd={() => openPicker(true)}
                last={
                  hydrated && pozosHydrated
                    ? lastLineup({ pozos, players, ownerId: user?.uid, byPairs })
                    : undefined
                }
                onRepeat={(lineup) => {
                  form.repeat(lineup)
                  offerUndo(`${lineup.slots.filter(isFilled).length} jugadores agregados`)
                }}
              />
            </ListSection>
          </div>

          <div className="flex flex-col gap-6">
            {!isMobile && <div className="px-4">{status}</div>}

            <div inert={submitting} className="space-y-6">
              <ListSection title="Detalles">
                <div className="space-y-4 pt-1">
                  <TextField
                    ref={nameRef}
                    label="Nombre"
                    example="Pozo del finde"
                    value={form.name}
                    onChange={(e) => {
                      form.setName(e.target.value)
                      setNameMissing(false)
                    }}
                    error={nameMissing ? "Ponele un nombre" : undefined}
                  />
                  <GroupCombobox
                    label="Grupo"
                    value={form.group}
                    onChange={form.setGroup}
                    groups={groups}
                    supporting="Los pozos de un grupo comparten estadísticas. Se puede cambiar después."
                  />
                </div>
              </ListSection>
              <MatchSettings form={form} />
              <AdvancedOptions form={form} />
            </div>

            {isMobile && (
              <ActionBar>
                {status}
                {submit}
              </ActionBar>
            )}
          </div>
        </div>
      </form>

      <PlayerPicker
        open={picking}
        onOpenChange={openPicker}
        slots={form.slots}
        byPairs={byPairs}
        players={players}
        loading={!hydrated}
        recentIds={recentIds}
        ownerId={user?.uid}
        onAdd={form.addPlayer}
        onRemove={form.removePlayer}
        progress={`${progress(form)} ${byPairs ? "parejas" : "jugadores"}`}
        hint={pickerHint(form)}
        complete={issue?.field !== "players"}
      />
      <ResponsiveConfirm
        open={blocker.state === "blocked"}
        onOpenChange={(open) => !open && blocker.reset?.()}
        title="¿Descartar el pozo?"
        description="Vas a perder los jugadores que elegiste"
        actions={[{ label: "Descartar", destructive: true, onSelect: () => blocker.proceed?.() }]}
        cancelLabel="Seguir editando"
      />
    </>
  )
}
