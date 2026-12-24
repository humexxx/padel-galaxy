import * as React from "react"

import { groupByMonth, type HistoryEntry } from "@/components/history/history"
import { HistoryRow } from "@/components/history/history-row"
import { useRememberedState } from "@/hooks/use-remembered-state"
import { DeletePozoDialog } from "@/components/pozo/delete-pozo-dialog"
import { List, ListSection } from "@/components/ui/list"
import { useCanDeletePozo } from "@/hooks/use-can-delete-pozo"
import type { Pozo } from "@/lib/pozo/types"

const PAGE_ROWS = 40

type Props = {
  entries: HistoryEntry[]
  query: string
  now: number
  showGroup: boolean
  viewerId?: string
  /** Changes with the search and the filters: another list starts short again. */
  listKey: string
}

/** The pozos by month. Years of them are drawn a page at a time, each one
 *  before the end of the previous one comes into view. */
export function HistoryList({ entries, query, now, showGroup, viewerId, listKey }: Props) {
  const canDelete = useCanDeletePozo()
  const [deleting, setDeleting] = React.useState<Pozo | null>(null)
  // Remembered so that going back finds a list tall enough to return to the
  // row that was opened.
  const [drawn, setDrawn] = useRememberedState("rows", { listKey, rows: PAGE_ROWS })
  const rows = drawn.listKey === listKey ? drawn.rows : PAGE_ROWS

  const months = React.useMemo(
    () => groupByMonth(entries.slice(0, rows), now),
    [entries, rows, now],
  )
  const menuSpace = entries.some(({ pozo }) => canDelete(pozo))

  return (
    <div className="@container space-y-6">
      {months.map((month) => (
        <ListSection key={month.key} title={month.title}>
          <List>
            {month.entries.map((entry) => (
              <HistoryRow
                key={entry.pozo.id}
                entry={entry}
                query={query}
                now={now}
                showGroup={showGroup}
                viewerId={viewerId}
                onDelete={canDelete(entry.pozo) ? setDeleting : undefined}
                menuSpace={menuSpace}
              />
            ))}
          </List>
        </ListSection>
      ))}
      {rows < entries.length && (
        <NearEnd
          key={rows}
          onReach={() => setDrawn({ listKey, rows: rows + PAGE_ROWS })}
        />
      )}
      <DeletePozoDialog pozo={deleting} onClose={() => setDeleting(null)} />
    </div>
  )
}

/** Fires once when the end of the list is about a screen away. */
function NearEnd({ onReach }: { onReach: () => void }) {
  const ref = React.useRef<HTMLDivElement>(null)
  const reach = React.useEffectEvent(onReach)
  React.useEffect(() => {
    const el = ref.current
    if (!el) return
    const observer = new IntersectionObserver(([entry]) => entry.isIntersecting && reach(), {
      root: el.closest("main"),
      rootMargin: "0px 0px 1000px",
    })
    observer.observe(el)
    return () => observer.disconnect()
  }, [])
  return <div ref={ref} aria-hidden />
}
