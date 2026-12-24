import * as React from "react"

import { ErrorIcon, FolderIcon, SearchIcon } from "@/components/icons"
import { GroupCreateDialog } from "@/components/pozo/group-create-dialog"
import { summarizeGroups, summaryLabel, type GroupSummary } from "@/components/pozo/group-summary"
import { Button } from "@/components/ui/button"
import { EmptyState } from "@/components/ui/empty-state"
import { List, ListRow, ListSkeleton } from "@/components/ui/list"
import { SearchField } from "@/components/ui/search-field"
import { useAuth } from "@/contexts/auth-context"
import { useGroups } from "@/hooks/use-groups"
import { useIsMobile } from "@/hooks/use-media-query"
import { useNow } from "@/hooks/use-now"
import type { GroupRecord } from "@/lib/groups"
import { normalizeName } from "@/lib/players"
import type { Pozo } from "@/lib/pozo/types"

type Props = {
  /** The viewer's pozos, to say something about each group. */
  pozos: Pozo[]
  pozosHydrated: boolean
  search: string
  onSearchChange: (search: string) => void
  creating: boolean
  onCreatingChange: (creating: boolean) => void
}

/** On phones, where the page has no search of its own: up to this many are
 *  found at a glance. */
const SEARCH_FROM = 9

export function GroupList({
  pozos,
  pozosHydrated,
  search,
  onSearchChange,
  creating,
  onCreatingChange,
}: Props) {
  const { isAdmin } = useAuth()
  const { groups, hydrated, unavailable } = useGroups()
  return (
    <>
      {unavailable ? (
        <div role="status">
          <EmptyState icon={ErrorIcon} title="No pudimos cargar los grupos">
            Revisá la conexión y volvé a intentar.
          </EmptyState>
        </div>
      ) : hydrated && pozosHydrated ? (
        <Groups
          groups={groups}
          pozos={pozos}
          search={search}
          onSearchChange={onSearchChange}
        />
      ) : (
        <ListSkeleton rows={4} />
      )}
      {isAdmin && (
        <GroupCreateDialog open={creating} onOpenChange={onCreatingChange} groups={groups} />
      )}
    </>
  )
}

function Groups({
  groups,
  pozos,
  search,
  onSearchChange,
}: Pick<Props, "pozos" | "search" | "onSearchChange"> & { groups: GroupRecord[] }) {
  const { user, isAdmin, isSuperAdmin } = useAuth()
  const isMobile = useIsMobile()
  const filtered = React.useMemo(() => {
    const q = normalizeName(search)
    return q ? groups.filter((g) => g.nameLower.includes(q)) : groups
  }, [groups, search])
  const now = useNow(60_000)
  const summaries = React.useMemo(() => summarizeGroups(pozos, now), [pozos, now])

  const results = filtered.length === 1 ? "1 grupo" : `${filtered.length} grupos`

  if (groups.length === 0) {
    return (
      <EmptyState
        icon={FolderIcon}
        title={isAdmin ? "Todavía no tenés grupos" : "Todavía no estás en ningún grupo"}
      >
        {isAdmin
          ? "Creá uno para juntar los pozos de una temporada, un club o una liga."
          : "Cuando juegues un pozo de un grupo, lo vas a ver acá."}
      </EmptyState>
    )
  }

  return (
    <div className="space-y-4">
      <p role="status" className="sr-only">
        {search.trim() && results}
      </p>
      {isMobile && (groups.length >= SEARCH_FROM || search !== "") && (
        <SearchField
          placeholder="Buscar grupo"
          enterKeyHint="search"
          value={search}
          onChange={(e) => onSearchChange(e.target.value)}
          onClear={() => onSearchChange("")}
          onKeyDown={(e) => {
            if (e.key === "Enter") e.currentTarget.blur()
          }}
        />
      )}
      {filtered.length === 0 ? (
        <EmptyState
          icon={SearchIcon}
          title="Ningún grupo coincide"
          action={
            <Button variant="secondary" onClick={() => onSearchChange("")}>
              Borrar búsqueda
            </Button>
          }
        />
      ) : (
        <List>
          {filtered.map((g) => (
            <GroupRow
              key={g.id}
              group={g}
              summary={summaries.get(g.id)}
              foreign={isAdmin && g.ownerId !== user?.uid}
              onlyMine={isAdmin && !isSuperAdmin}
              now={now}
            />
          ))}
        </List>
      )}
    </div>
  )
}

function GroupRow({
  group,
  summary,
  foreign,
  onlyMine,
  now,
}: {
  group: GroupRecord
  summary: GroupSummary | undefined
  /** Someone else's group. */
  foreign: boolean
  /** The summary leaves out the pozos of other organizers. */
  onlyMine: boolean
  now: number
}) {
  return (
    <ListRow
      to={`/pozos/grupos/${group.id}`}
      leading={
        <span className="flex size-10 items-center justify-center rounded-full bg-secondary text-secondary-foreground">
          <FolderIcon filled />
        </span>
      }
      title={group.name}
      supporting={
        <>
          {(summary || !foreign) && (
            <span className="block">{summaryLabel(summary, now, onlyMine)}</span>
          )}
          {foreign && <span className="block">De otro organizador</span>}
        </>
      }
    />
  )
}
