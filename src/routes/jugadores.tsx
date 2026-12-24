import * as React from "react"
import { Link } from "react-router"

import { ErrorIcon, GroupIcon, SearchIcon } from "@/components/icons"
import { useAddressSearch } from "@/components/history/use-address-search"
import { PageContainer } from "@/components/page-container"
import { shortDate } from "@/components/player/history"
import {
  accountState,
  groupByLetter,
  searchRoster,
  type AccountState,
  type RosterSection,
} from "@/components/player/roster"
import { useRememberedState } from "@/hooks/use-remembered-state"
import { PageHeader } from "@/components/shell/page-header"
import { Button } from "@/components/ui/button"
import { ChipRow, FilterChip } from "@/components/ui/chip"
import { EmptyState } from "@/components/ui/empty-state"
import { List, ListRow, ListSection } from "@/components/ui/list"
import { Monogram } from "@/components/ui/monogram"
import { Skeleton } from "@/components/ui/skeleton"
import { usePlayers } from "@/hooks/use-players"
import type { PlayerRecord } from "@/lib/players"
import { cn } from "@/lib/utils"

const STATES: { value: AccountState; label: string }[] = [
  { value: "linked", label: "Con cuenta" },
  { value: "invited", label: "Invitados" },
  { value: "none", label: "Sin invitar" },
]

export function JugadoresPage() {
  const { players, hydrated, unavailable } = usePlayers()
  // Another page's search box can send them here with something to look for.
  const [search, setSearch] = useAddressSearch("roster-search")
  const [state, setState] = useRememberedState<AccountState | null>("roster-state", null)

  const narrowed = search.trim() !== "" || state !== null
  const found = React.useMemo(() => searchRoster(players, search), [players, search])
  const shown = React.useMemo(
    () => (state ? found.filter((p) => accountState(p) === state) : found),
    [found, state],
  )
  const sections = React.useMemo(() => (narrowed ? [] : groupByLetter(shown)), [shown, narrowed])

  const results = shown.length === 1 ? "1 jugador" : `${shown.length} jugadores`

  if (unavailable && players.length === 0) {
    return (
      <PageContainer>
        <PageHeader title="Jugadores" />
        <div role="status">
          <EmptyState icon={ErrorIcon} title="No pudimos cargar tus jugadores">
            Revisá la conexión y volvé a intentar.
          </EmptyState>
        </div>
      </PageContainer>
    )
  }

  if (hydrated && players.length === 0) {
    return (
      <PageContainer>
        <PageHeader title="Jugadores" />
        <EmptyState
          icon={GroupIcon}
          title="Todavía no tenés jugadores"
          action={
            <Button asChild>
              <Link to="/pozos/nuevo">Crear un pozo</Link>
            </Button>
          }
        >
          Se agregan solos cuando escribís sus nombres en un pozo o en una clase.
        </EmptyState>
      </PageContainer>
    )
  }

  return (
    <PageContainer className="space-y-4">
      <PageHeader
        title="Jugadores"
        search={{ value: search, onChange: setSearch, placeholder: "Buscar jugadores" }}
      />

      {hydrated ? (
        <>
          <ChipRow role="group" aria-label="Filtrar por cuenta">
            {STATES.map(({ value, label }) => (
              <FilterChip
                key={value}
                selected={state === value}
                onClick={() => setState(state === value ? null : value)}
                className={cn("gap-1.5 pr-2.5", state === value ? "pl-1.5" : "pl-2.5")}
              >
                {label}{" "}
                <span className="font-normal tabular-nums">
                  {found.filter((p) => accountState(p) === value).length}
                </span>
              </FilterChip>
            ))}
          </ChipRow>

          <p role="status" className="sr-only">
            {narrowed && results}
          </p>

          {shown.length === 0 ? (
            <EmptyState
              icon={SearchIcon}
              title="Ningún jugador coincide"
              action={
                <Button
                  variant="secondary"
                  onClick={() => {
                    setSearch("")
                    setState(null)
                  }}
                >
                  Borrar filtros
                </Button>
              }
            />
          ) : narrowed ? (
            <ListSection title={results}>
              <List>
                {shown.map((p) => (
                  <PlayerRow key={p.id} player={p} accountShown={state !== "linked"} />
                ))}
              </List>
            </ListSection>
          ) : (
            <AddressBook sections={sections} />
          )}
        </>
      ) : (
        <RosterSkeleton />
      )}
    </PageContainer>
  )
}

/** A group per letter on phones. On wide screens the letters go to the side
 *  and the names are one list from top to bottom. */
function AddressBook({ sections }: { sections: RosterSection[] }) {
  return (
    <div className="space-y-1 lg:space-y-0.5">
      {sections.map(({ letter, players }, i) => {
        const id = `letra-${letter === "#" ? "otros" : letter}`
        return (
          <section
            key={letter}
            aria-labelledby={id}
            className="space-y-1 lg:grid lg:grid-cols-[2.5rem_minmax(0,1fr)] lg:space-y-0"
          >
            <h2
              id={id}
              className="flex h-6 items-center px-4 text-sm font-medium text-muted-foreground lg:h-14 lg:px-1"
            >
              {letter}
            </h2>
            <List>
              {players.map((p, j) => (
                <PlayerRow
                  key={p.id}
                  player={p}
                  className={cn(
                    (i > 0 || j > 0) && "lg:first:rounded-t-[4px]",
                    (i < sections.length - 1 || j < players.length - 1) &&
                      "lg:last:rounded-b-[4px]",
                  )}
                />
              ))}
            </List>
          </section>
        )
      })}
    </div>
  )
}

/** Only what sets a player apart: most of them have no account, and that
 *  goes without saying. */
function accountNote(player: PlayerRecord): { short: string; long: string } | null {
  switch (accountState(player)) {
    case "linked":
      return { short: "Con cuenta", long: "Con cuenta" }
    case "invited": {
      const date = shortDate(player.invitedAt!)
      return { short: `Invitado el ${date}`, long: `Invitación enviada el ${date}` }
    }
    case "none":
      return null
  }
}

/** Two lines, or one with columns where they fit. */
function PlayerRow({
  player,
  accountShown = true,
  className,
}: {
  player: PlayerRecord
  /** False when the filter already says it of all of them. */
  accountShown?: boolean
  className?: string
}) {
  const note = accountShown ? accountNote(player) : null
  const email = player.invitedEmail
  return (
    <ListRow
      to={`/jugadores/${player.id}`}
      leading={<Monogram name={player.name} />}
      title={player.name}
      supporting={note && <span className="lg:hidden">{note.long}</span>}
      trailing={
        (email || note) && (
          <>
            {email && <span className="hidden max-w-64 truncate sm:block lg:hidden">{email}</span>}
            <span className="hidden w-64 truncate lg:block xl:w-80">{email}</span>
            {accountShown && <span className="hidden w-32 lg:block">{note?.short}</span>}
          </>
        )
      }
      className={cn("lg:*:py-2", className)}
    />
  )
}

function RosterSkeleton() {
  return (
    <div role="status" aria-busy="true" aria-label="Cargando" className="space-y-4">
      <div className="flex gap-2 py-2">
        <Skeleton className="h-8 w-28 rounded-lg" />
        <Skeleton className="h-8 w-24 rounded-lg" />
        <Skeleton className="h-8 w-28 rounded-lg" />
      </div>
      <div className="space-y-1 lg:grid lg:grid-cols-[2.5rem_minmax(0,1fr)] lg:space-y-0">
        <div className="flex h-6 items-center px-4 lg:h-14 lg:px-1">
          <Skeleton className="size-4" />
        </div>
        <List aria-hidden>
          {Array.from({ length: 10 }, (_, i) => (
            <ListRow
              key={i}
              leading={<Skeleton className="size-10 rounded-full" />}
              title={<Skeleton className="my-1 h-4 w-32" />}
              className="lg:*:py-2"
            />
          ))}
        </List>
      </div>
    </div>
  )
}
