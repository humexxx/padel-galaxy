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
import { Button } from "@/components/ui/button"
import { ListSkeleton, RadioList } from "@/components/ui/list"
import { Monogram } from "@/components/ui/monogram"
import { ResponsiveConfirm } from "@/components/ui/responsive-confirm"
import { ResponsiveDialog } from "@/components/ui/responsive-dialog"
import { Spinner } from "@/components/ui/spinner"
import { usePlayers } from "@/hooks/use-players"
import type { PlayerRecord } from "@/lib/players"
import { hasTwoAccounts, loadAccount, mergePlayers, type Account } from "@/lib/players-merge"

type Props = {
  /** The one that stays and takes everything the duplicate has. */
  player: PlayerRecord
  open: boolean
  onOpenChange: (open: boolean) => void
}

/**
 * For the same person entered twice in different pozos: pick the duplicate,
 * confirm, and its results move here. If each one has an account of its own,
 * they also pick which one the person goes on with.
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
  // Only when there are two: the one that is kept.
  const [account, setAccount] = React.useState<Account | null>(null)
  // Counts the times someone was picked: their accounts are read again.
  const [attempt, setAttempt] = React.useState(0)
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

  const choosing = duplicate !== null && hasTwoAccounts(duplicate, player) && !account

  function chooseAccountAgain() {
    setAccount(null)
    setError(null)
    // It may have failed because they aren't what they were.
    setAttempt(attempt + 1)
  }

  async function handleMerge() {
    if (!duplicate) return
    setMerging(true)
    setError(null)
    try {
      const { pozosUpdated } = await (account
        ? mergePlayers(duplicate, player, account.uid)
        : mergePlayers(duplicate, player))
      toast.success(`${duplicate.name} se unió con ${player.name}`, {
        description:
          pozosUpdated === 1 ? "1 pozo actualizado" : `${pozosUpdated} pozos actualizados`,
      })
      close()
    } catch (err) {
      console.error("Error merging players:", err)
      const message = errorText(err, "No se pudieron unir. Probá de nuevo.")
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
            setAccount(null)
            setAttempt(attempt + 1)
            setError(null)
            setConfirming(true)
          }}
        />
      </ResponsiveDialog>
      {duplicate && (
        <AccountDialog
          key={attempt}
          open={open && confirming && choosing}
          onClose={close}
          onBack={() => setConfirming(false)}
          onPick={setAccount}
          player={player}
          duplicate={duplicate}
        />
      )}
      <ResponsiveConfirm
        open={open && confirming && !choosing}
        onOpenChange={(next) => !next && !merging && close()}
        title={`¿Unir a ${duplicate?.name} con ${player.name}?`}
        description={
          <>
            <span ref={questionRef}>
              {moves} de {duplicate?.name} pasan a {player.name}, y {duplicate?.name} se elimina de
              los jugadores.
              {account &&
                ` Desde ahora entra solo con ${account.email ?? "la cuenta elegida"}: la otra cuenta queda sin pozos.`}{" "}
              No se puede deshacer.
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
            label: merging ? "Uniendo…" : "Unir",
            onSelect: handleMerge,
            destructive: true,
          },
          account
            ? { label: "Elegir otra cuenta", onSelect: chooseAccountAgain }
            : { label: "Elegir otro", onSelect: () => setConfirming(false) },
        ]}
        busy={merging}
      />
    </>
  )
}

/** The same person signed up twice: which of the two accounts is theirs. */
function AccountDialog({
  open,
  onClose,
  onBack,
  onPick,
  player,
  duplicate,
}: {
  open: boolean
  onClose: () => void
  onBack: () => void
  onPick: (account: Account) => void
  player: PlayerRecord
  duplicate: PlayerRecord
}) {
  const [accounts, setAccounts] = React.useState<Account[] | null>(null)
  const [failed, setFailed] = React.useState(false)
  const [picked, setPicked] = React.useState<string | null>(null)

  React.useEffect(() => {
    let current = true
    if (!open || accounts || failed) return
    Promise.all([loadAccount(player), loadAccount(duplicate)]).then(
      (both) => current && setAccounts(both),
      (err) => {
        console.error("Error loading the accounts:", err)
        if (current) setFailed(true)
      },
    )
    return () => {
      current = false
    }
  }, [open, accounts, failed, player, duplicate])

  const organizers = accounts?.filter((a) => a.organizer) ?? []
  const canStay = (a: Account) => !a.gone && (organizers.length === 0 || a.organizer)
  const chosen = accounts?.find((a) => a.uid === picked) ?? accounts?.find(canStay) ?? null
  const stuck = organizers.length > 1 || !chosen

  return (
    <ResponsiveDialog
      open={open}
      onOpenChange={(next) => !next && onClose()}
      title="¿Con qué cuenta sigue?"
      closeButton
      description={`${duplicate.name} y ${player.name} tienen una cuenta cada uno. La que elijas se queda con todos los pozos, y la otra ya no se usa.`}
      footer={
        <>
          <Button variant="ghost" className="text-primary" onClick={onBack}>
            Elegir otro jugador
          </Button>
          {failed ? (
            <Button onClick={() => setFailed(false)}>Probar de nuevo</Button>
          ) : (
            <Button disabled={!chosen || stuck} onClick={() => chosen && onPick(chosen)}>
              Continuar
            </Button>
          )}
        </>
      }
    >
      {failed ? (
        <p role="alert" className="text-sm text-destructive">
          No pudimos ver las cuentas. Fijate si tenés conexión.
        </p>
      ) : !accounts ? (
        <ListSkeleton rows={2} />
      ) : (
        <>
          <RadioList
            label="Cuenta que se queda"
            value={chosen?.uid ?? ""}
            onChange={setPicked}
            disabled={stuck}
            options={accounts.map((a, i) => ({
              value: a.uid,
              title: a.email ?? "Cuenta sin email",
              supporting: a.gone
                ? `Era la de ${[player, duplicate][i].name}, pero ya no existe`
                : `La de ${[player, duplicate][i].name}${a.organizer ? ", que organiza pozos" : ""}`,
              disabled: !canStay(a),
            }))}
          />
          {organizers.length === 0 && stuck && (
            <p className="mt-2 px-4 text-sm text-muted-foreground">
              Ninguna de las dos existe ya, así que no hay con cuál seguir.
            </p>
          )}
          {organizers.length > 0 && (
            <p className="mt-2 px-4 text-sm text-muted-foreground">
              {organizers.length > 1
                ? "Las dos organizan pozos, así que no se pueden unir."
                : stuck
                  ? "La que organiza pozos tendría que quedar, pero ya no existe."
                  : "La que organiza pozos tiene que quedar."}
            </p>
          )}
        </>
      )}
    </ResponsiveDialog>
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
    const likely = similarPlayers(player, rest).slice(0, 3)
    return { likely, others: sortByName(rest.filter((p) => !likely.includes(p))) }
  }, [players, player, search])

  const row = (p: PlayerRecord) => (
    <DuplicateRow key={p.id} player={p} onPick={onPick} />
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
  onPick,
}: {
  player: PlayerRecord
  onPick: (duplicate: PlayerRecord) => void
}) {
  const state = accountState(player)
  // Two people can share a name, and what tells their accounts apart is this.
  const detail =
    state === "linked"
      ? ["Con cuenta", player.invitedEmail].filter(Boolean).join(" · ")
      : state === "invited" && (player.invitedEmail ?? "Invitado")
  return (
    <CommandItem
      value={player.id}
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
