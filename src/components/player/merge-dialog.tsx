import * as React from "react"
import { toast } from "sonner"

import { errorText } from "@/components/player/error-text"
import { accountState, searchRoster, similarPlayers, sortByName } from "@/components/player/roster"
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "@/components/ui/command"
import { Monogram } from "@/components/ui/monogram"
import { ResponsiveConfirm } from "@/components/ui/responsive-confirm"
import { ResponsiveDialog } from "@/components/ui/responsive-dialog"
import { Spinner } from "@/components/ui/spinner"
import { usePlayers } from "@/hooks/use-players"
import type { PlayerRecord } from "@/lib/players"
import { isMergeBlocked, mergePlayers } from "@/lib/players-merge"

type Props = {
  /** The one that stays and takes everything the duplicate has. */
  player: PlayerRecord
  open: boolean
  onOpenChange: (open: boolean) => void
}

/**
 * For the same person entered twice in different pozos: pick the duplicate,
 * confirm, and its results move here.
 */
export function MergeDialog(props: Props) {
  // Loads the whole roster, which most visits to a player never need. Once
  // it's here it stays: going back to pick another one shouldn't load it again.
  const [opened, setOpened] = React.useState(props.open)
  if (props.open && !opened) setOpened(true)
  return opened && <MergeFlow {...props} />
}

function MergeFlow({ player, open, onOpenChange }: Props) {
  const { players, hydrated } = usePlayers()
  const [search, setSearch] = React.useState("")
  const [duplicate, setDuplicate] = React.useState<PlayerRecord | null>(null)
  const [confirming, setConfirming] = React.useState(false)
  const [merging, setMerging] = React.useState(false)
  const [error, setError] = React.useState<string | null>(null)
  const questionRef = React.useRef<HTMLSpanElement>(null)

  // The duplicate stays in state: the question still says its name while it
  // slides away.
  function close() {
    onOpenChange(false)
    setConfirming(false)
    setSearch("")
  }

  async function handleMerge() {
    if (!duplicate) return
    setMerging(true)
    setError(null)
    try {
      const { pozosUpdated } = await mergePlayers(duplicate, player)
      toast.success(`${duplicate.name} se fusionó con ${player.name}`, {
        description:
          pozosUpdated === 1 ? "1 pozo actualizado" : `${pozosUpdated} pozos actualizados`,
      })
      close()
    } catch (err) {
      console.error("Error merging players:", err)
      const message = errorText(err, "No se pudo fusionar. Probá de nuevo.")
      // A snackbar would cover the button to try again. It's for when they
      // left the page and there's no question left to say it in.
      if (questionRef.current) setError(message)
      else toast.error(message)
    } finally {
      setMerging(false)
    }
  }

  const moves =
    duplicate?.linkedUid && !player.linkedUid
      ? "Los pozos, los resultados y la cuenta"
      : "Todos los pozos y resultados"

  return (
    <>
      <ResponsiveDialog
        tall
        open={open && !confirming}
        onOpenChange={(next) => !next && close()}
        title="¿Cuál es el duplicado?"
        description={`Sus pozos y resultados pasan a ${player.name}.`}
        className="sm:overflow-hidden sm:pb-0"
      >
        <DuplicateList
          player={player}
          players={players}
          loading={!hydrated}
          search={search}
          onSearchChange={setSearch}
          onPick={(picked) => {
            setDuplicate(picked)
            setError(null)
            setConfirming(true)
          }}
        />
      </ResponsiveDialog>
      <ResponsiveConfirm
        open={open && confirming}
        onOpenChange={(next) => !next && !merging && close()}
        title={`¿Fusionar a ${duplicate?.name} con ${player.name}?`}
        description={
          <>
            <span ref={questionRef}>
              {moves} de {duplicate?.name} pasan a {player.name}, y {duplicate?.name} se elimina de
              los jugadores. No se puede deshacer.
            </span>
            {error && (
              <span role="alert" className="mt-3 block text-destructive">
                {error}
              </span>
            )}
          </>
        }
        actions={[
          {
            label: merging ? "Fusionando…" : "Fusionar",
            onSelect: handleMerge,
            destructive: true,
          },
          { label: "Elegir otro", onSelect: () => setConfirming(false) },
        ]}
        busy={merging}
      />
    </>
  )
}

const MAX_ROWS = 50

function DuplicateList({
  player,
  players,
  loading,
  search,
  onSearchChange,
  onPick,
}: {
  player: PlayerRecord
  players: PlayerRecord[]
  loading: boolean
  search: string
  onSearchChange: (search: string) => void
  onPick: (duplicate: PlayerRecord) => void
}) {
  const { likely, others } = React.useMemo(() => {
    const rest = players.filter((p) => p.id !== player.id)
    if (search.trim()) return { likely: [], others: searchRoster(rest, search) }
    const likely = similarPlayers(player, rest)
      .filter((p) => !isMergeBlocked(p, player))
      .slice(0, 3)
    return { likely, others: sortByName(rest.filter((p) => !likely.includes(p))) }
  }, [players, player, search])

  const row = (p: PlayerRecord) => (
    <DuplicateRow key={p.id} player={p} blocked={isMergeBlocked(p, player)} onPick={onPick} />
  )

  return (
    <Command
      shouldFilter={false}
      label="Jugador duplicado"
      className="-mx-2 -mb-4 h-[calc(100%+1rem)] w-auto rounded-none! bg-transparent p-0 sm:mb-0 sm:h-auto"
    >
      <CommandInput
        value={search}
        onValueChange={onSearchChange}
        placeholder="Buscar jugador…"
      />
      <CommandList className="max-h-none min-h-0 flex-1 pb-4 sm:h-80 sm:flex-none">
        {loading ? (
          <div className="flex justify-center py-6 text-primary">
            <Spinner label="Cargando" />
          </div>
        ) : (
          <CommandEmpty>Ningún jugador coincide</CommandEmpty>
        )}
        {likely.length > 0 && <CommandGroup heading="Se parecen">{likely.map(row)}</CommandGroup>}
        {others.length > 0 && (
          <CommandGroup heading={likely.length > 0 ? "Todos" : undefined}>
            {others.slice(0, MAX_ROWS).map(row)}
          </CommandGroup>
        )}
        {others.length > MAX_ROWS && (
          <p className="px-4 py-3 text-sm text-muted-foreground">
            Escribí el nombre para ver los demás
          </p>
        )}
      </CommandList>
    </Command>
  )
}

function DuplicateRow({
  player,
  blocked,
  onPick,
}: {
  player: PlayerRecord
  blocked: boolean
  onPick: (duplicate: PlayerRecord) => void
}) {
  const state = accountState(player)
  const detail = blocked
    ? "Tiene otra cuenta, no se puede fusionar"
    : state === "linked"
      ? "Con cuenta"
      : state === "invited" && (player.invitedEmail ?? "Invitado")
  return (
    <CommandItem
      value={player.id}
      disabled={blocked}
      onSelect={() => onPick(player)}
    >
      <Monogram name={player.name} className="size-9 text-base" />
      <span className="min-w-0 flex-1">
        <span className="block truncate">{player.name}</span>
        {detail && <span className="block truncate text-xs text-muted-foreground">{detail}</span>}
      </span>
    </CommandItem>
  )
}
