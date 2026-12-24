import * as React from "react"
import { Link } from "react-router"

import {
  ANY_GROUP,
  buildHistory,
  filterHistory,
  hasFilters,
  NO_FILTERS,
} from "@/components/history/history"
import { HistoryFilters } from "@/components/history/history-filters"
import { HistoryList } from "@/components/history/history-list"
import { useAddressSearch } from "@/components/history/use-address-search"
import { useRememberedState } from "@/hooks/use-remembered-state"
import { ErrorIcon, HistoryIcon, SearchIcon } from "@/components/icons"
import { PageContainer } from "@/components/page-container"
import { PageHeader } from "@/components/shell/page-header"
import { Button } from "@/components/ui/button"
import { EmptyState } from "@/components/ui/empty-state"
import { ListSkeleton } from "@/components/ui/list"
import { Skeleton } from "@/components/ui/skeleton"
import { useAuth } from "@/contexts/auth-context"
import { useGroups } from "@/hooks/use-groups"
import { useMyPlayer } from "@/hooks/use-players"
import { useNow } from "@/hooks/use-now"
import { usePozos } from "@/hooks/use-pozos"

export function HistorialPage() {
  const { isAdmin } = useAuth()
  const { pozos, hydrated, known } = usePozos({ complete: true })
  const groupList = useGroups()
  const groups = groupList.hydrated ? groupList.groups : null
  const { player: me } = useMyPlayer()
  // By day, so that the list isn't drawn again every minute.
  const now = new Date(useNow(60_000)).setHours(0, 0, 0, 0)
  // Another page's search box can send them here with something to look for.
  const [search, setSearch] = useAddressSearch("search")
  const [filters, setFilters] = useRememberedState("filters", NO_FILTERS)
  // The box takes every key at once; the list catches up behind it.
  const query = React.useDeferredValue(search).trim()
  const contentRef = React.useRef<HTMLDivElement>(null)

  const history = React.useMemo(() => buildHistory(pozos, groups), [pozos, groups])
  const results = React.useMemo(
    () => filterHistory(history, filters, query, now),
    [history, filters, query, now],
  )

  const empty = hydrated && history.length === 0
  // Until the groups' names are in, a search for one of them finds nothing.
  const loading = !hydrated || (results.length === 0 && !groups)
  const filtered = hasFilters(filters)
  const total = `${history.length} ${history.length === 1 ? "pozo" : "pozos"}`
  const count = !loading && (filtered || query) ? `${results.length} de ${total}` : null

  /** Another list reads from its beginning, wherever the last one was left. */
  function backToTop() {
    const scroller = contentRef.current?.closest("main")
    if (scroller) scroller.scrollTop = 0
  }

  return (
    <PageContainer className="space-y-4">
      <PageHeader
        title="Historial"
        search={
          empty
            ? undefined
            : {
                value: search,
                onChange: (next) => {
                  setSearch(next)
                  backToTop()
                },
                placeholder: "Buscar pozos",
              }
        }
      />
      <p role="status" className="sr-only">
        {!loading && !empty && (count ?? total)}
      </p>

      {empty && !known ? (
        <div role="status">
          <EmptyState icon={ErrorIcon} title="No pudimos cargar el historial">
            Revisá la conexión y volvé a intentar.
          </EmptyState>
        </div>
      ) : empty ? (
        <EmptyHistory organizer={isAdmin} />
      ) : (
        <div ref={contentRef} className="space-y-4">
          <HistoryFilters
            value={filters}
            onChange={(next) => {
              setFilters(next)
              backToTop()
            }}
            groups={groups}
            bySize={isAdmin}
            count={results.length > 0 ? count : null}
          />
          {loading ? (
            <div className="space-y-2 max-sm:[&_li]:h-22">
              <div className="flex h-6 items-center px-4">
                <Skeleton className="h-4 w-24" />
              </div>
              <ListSkeleton rows={8} />
            </div>
          ) : results.length > 0 ? (
            <HistoryList
              entries={results}
              query={query}
              now={now}
              showGroup={filters.groupId === ANY_GROUP}
              viewerId={me?.id}
              listKey={[query, filters.period, filters.groupId, filters.size].join("|")}
            />
          ) : (
            <EmptyState
              icon={SearchIcon}
              title="Ningún pozo coincide"
              action={
                filtered ? (
                  <Button variant="secondary" onClick={() => setFilters(NO_FILTERS)}>
                    Borrar filtros
                  </Button>
                ) : (
                  <Button variant="secondary" onClick={() => setSearch("")}>
                    Borrar búsqueda
                  </Button>
                )
              }
            >
              {filtered ? null : "Fijate cómo está escrito o probá con otro nombre."}
            </EmptyState>
          )}
        </div>
      )}
    </PageContainer>
  )
}

function EmptyHistory({ organizer }: { organizer: boolean }) {
  return (
    <EmptyState
      icon={HistoryIcon}
      title={organizer ? "Todavía no terminaste ningún pozo" : "Todavía no jugaste ningún pozo"}
      action={
        <Button asChild variant="secondary">
          <Link to="/pozos">Ir a Pozos</Link>
        </Button>
      }
    >
      {organizer
        ? "Cuando termines uno, acá quedan el podio y las posiciones."
        : "Cuando termine uno en el que juegues, acá vas a ver el podio y las posiciones."}
    </EmptyState>
  )
}
