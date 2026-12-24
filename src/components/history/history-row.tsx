import * as React from "react"
import { Link } from "react-router"

import {
  dayLabel,
  foundLabel,
  placeOf,
  winnerLabel,
  winnersOf,
  type HistoryEntry,
} from "@/components/history/history"
import { WinnerAvatar } from "@/components/history/winner-avatar"
import { DeleteIcon, FolderIcon, MoreVertIcon } from "@/components/icons"
import { Button } from "@/components/ui/button"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { cn } from "@/lib/utils"
import { pozoSizeLabel } from "@/lib/pozo/format"
import type { Pozo } from "@/lib/pozo/types"

type Props = {
  entry: HistoryEntry
  query: string
  now: number
  /** False while the list is filtered by group: they would all say the same. */
  showGroup: boolean
  /** The player the viewer is, to say how it went for them. */
  viewerId?: string
  /** Left out when the viewer can't delete this pozo. */
  onDelete?: (pozo: Pozo) => void
  /** Another row has a menu: keep its place so the columns still line up. */
  menuSpace: boolean
}

/**
 * A finished pozo. All of the row opens it, through a link that stretches
 * over it; the group and the menu sit on top with their own target.
 */
export const HistoryRow = React.memo(function HistoryRow({
  entry,
  query,
  now,
  showGroup,
  viewerId,
  onDelete,
  menuSpace,
}: Props) {
  const { pozo, at, groupName } = entry
  const found = foundLabel(entry, query)
  const day = dayLabel(at, now)
  const place = viewerId ? placeOf(pozo, viewerId) : null
  const viewerPlace = place !== null && place > 1 && `Saliste ${place}°`
  const group = showGroup && groupName
  // Rows that grow when the names arrive would move the one the viewer came
  // back to.
  const groupLine = showGroup && groupName === undefined
  const groupPath = `/pozos/grupos/${pozo.groupId}`

  return (
    <li
      data-slot="list-row"
      className={cn(
        "group/row relative flex min-h-[4.5rem] items-center rounded-[4px] bg-card pl-4 text-card-foreground first:rounded-t-[20px] last:rounded-b-[20px]",
        menuSpace ? "pr-2" : "pr-4",
      )}
    >
      <WinnerAvatar names={winnersOf(pozo)} />
      <div className={cn("min-w-0 flex-1 py-3 pl-4 @2xl:pr-4", menuSpace && "pr-1")}>
        <div className="flex items-baseline gap-3">
          <Link
            to={`/pozos/${pozo.id}`}
            className={cn(
              "min-w-0 flex-1 text-base leading-6 outline-none",
              "after:absolute after:inset-0 after:rounded-[4px] after:transition-colors group-first/row:after:rounded-t-[20px] group-last/row:after:rounded-b-[20px] hover:after:bg-foreground/5 focus-visible:after:ring-2 focus-visible:after:ring-ring focus-visible:after:ring-inset active:after:bg-foreground/10",
            )}
          >
            <span className="line-clamp-2 wrap-anywhere">{pozo.name}</span>
          </Link>
          <span className="shrink-0 text-sm text-muted-foreground @2xl:hidden">{day}</span>
        </div>
        {/* Two lines on a phone, where they rarely fit in one. In one, the
            winners' names are the first to be cut. */}
        <p className="text-sm leading-5 text-muted-foreground @md:flex">
          <span className={cn("block @md:truncate", place === 1 && "text-foreground")}>
            {winnerLabel(pozo, viewerId)}
          </span>
          {!found && (viewerPlace || group) && (
            <span
              className={cn(
                "block truncate @md:max-w-3/5 @md:shrink-0",
                !viewerPlace && "@2xl:hidden",
              )}
            >
              <span className="hidden @md:inline">&nbsp;· </span>
              {viewerPlace && <span className="text-foreground">{viewerPlace}</span>}
              {group && (
                <span className="@2xl:hidden">
                  {viewerPlace && " · "}
                  {group}
                </span>
              )}
            </span>
          )}
          {!found && !viewerPlace && groupLine && <span className="block h-5 @md:hidden" />}
        </p>
        {found && <p className="text-sm leading-5">{found}</p>}
      </div>

      <div className="hidden shrink-0 items-center text-sm text-muted-foreground @2xl:flex">
        <span className="w-40 @4xl:w-56">
          {groupName && (
            <Link
              to={groupPath}
              className="relative inline-flex h-10 max-w-full items-center gap-2 rounded-sm pr-2 outline-none hover:text-foreground hover:underline focus-visible:ring-2 focus-visible:ring-ring"
            >
              <FolderIcon className="size-5 shrink-0" />
              <span className="truncate">{groupName}</span>
            </Link>
          )}
        </span>
        <span className="w-24 @4xl:w-32">{pozoSizeLabel(pozo)}</span>
        <span className="w-14 text-right">{day}</span>
      </div>

      {onDelete ? (
        <span className="relative flex shrink-0 @2xl:ml-2">
          <DropdownMenu>
            <DropdownMenuTrigger
              render={
                <Button variant="ghost" size="icon" aria-label={`Más opciones de ${pozo.name}`} />
              }
            >
              <MoreVertIcon />
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-52">
              {groupName && (
                <>
                  <DropdownMenuItem render={<Link to={groupPath} />}>
                    <FolderIcon />
                    Ver grupo
                  </DropdownMenuItem>
                  <DropdownMenuSeparator />
                </>
              )}
              <DropdownMenuItem variant="destructive" onClick={() => onDelete(pozo)}>
                <DeleteIcon />
                Eliminar pozo
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </span>
      ) : (
        menuSpace && <span className="w-12 shrink-0 sm:w-10 @2xl:ml-2" />
      )}
    </li>
  )
})
