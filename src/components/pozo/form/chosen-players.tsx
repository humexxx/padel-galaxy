import { HistoryIcon, PersonAddIcon } from "@/components/icons"
import { lineupNames, type Lineup } from "@/components/pozo/form/last-lineup"
import { PairList } from "@/components/pozo/form/pair-list"
import { RemoveButton, SlotBadge } from "@/components/pozo/form/slot-parts"
import { isFilled, pairsOf } from "@/components/pozo/form/slots"
import type { PozoFormState } from "@/components/pozo/form/use-pozo-form"
import { List, ListRow } from "@/components/ui/list"
import { Monogram } from "@/components/ui/monogram"
import { Skeleton } from "@/components/ui/skeleton"
import type { PlayerRecord } from "@/lib/players"
import { cn } from "@/lib/utils"

export type Roster = {
  players: PlayerRecord[]
  /** The latest to play first. */
  recentIds: ReadonlySet<string>
  ownerId?: string
}

type Props = {
  form: PozoFormState
  roster: Roster
  /** Opens the picker. */
  onAdd: () => void
  /** The organizer's last pozo, if there is one to repeat. Undefined until
   *  that is known. */
  last: Lineup | null | undefined
  onRepeat: (lineup: Lineup) => void
}

const circleClass = "flex size-10 items-center justify-center rounded-full"

/** Who plays, as chosen so far, under the row that adds more. */
export function ChosenPlayers({ form, roster, onAdd, last, onRepeat }: Props) {
  const { byPairs, chosen, slots, repeated } = form
  const empty = chosen.length === 0

  return (
    <div className="@container space-y-2">
      <List className="overflow-hidden rounded-[20px] @xl:grid @xl:grid-cols-2">
        <ListRow
          leading={
            <span
              className={cn(
                circleClass,
                empty
                  ? "bg-primary text-primary-foreground"
                  : "bg-secondary text-secondary-foreground",
              )}
            >
              <PersonAddIcon />
            </span>
          }
          title={<span className="font-medium text-primary">Agregar jugadores</span>}
          supporting={
            empty &&
            (byPairs
              ? "De a dos, así se arman las parejas"
              : "De tu lista o escribiendo el nombre")
          }
          onClick={onAdd}
          className="col-span-full"
        />
        {empty && last && (
          <ListRow
            leading={
              <span className={cn(circleClass, "bg-muted")}>
                <HistoryIcon />
              </span>
            }
            title={
              byPairs
                ? `Repetir las ${pairsOf(last.slots).length} del último pozo`
                : `Repetir los ${last.slots.length} del último pozo`
            }
            supporting={<span className="block truncate">{lineupNames(last, byPairs)}</span>}
            onClick={() => onRepeat(last)}
            className="col-span-full"
          />
        )}
        {empty && last === undefined && (
          <li
            aria-hidden
            className="col-span-full flex h-[4.5rem] items-center gap-4 rounded-[4px] bg-card px-4"
          >
            <Skeleton className="size-10 shrink-0 rounded-full" />
            <span className="flex-1 space-y-2">
              <Skeleton className="h-4 w-3/5" />
              <Skeleton className="h-3 w-4/5" />
            </span>
          </li>
        )}
        {!byPairs &&
          slots.map(
            (slot, index) =>
              isFilled(slot) && (
                <ListRow
                  key={slot.id ?? `${slot.name}-${index}`}
                  // In two columns the list rounds its own corners, and an odd
                  // last one closes the row.
                  className="last:rounded-b-[4px] @xl:last:even:col-span-full"
                  leading={<Monogram name={slot.name} />}
                  title={slot.name}
                  trailing={<SlotBadge slot={slot} repeated={repeated} />}
                  action={
                    <RemoveButton
                      label={`Quitar a ${slot.name}`}
                      onClick={() => form.removePlayer(index)}
                    />
                  }
                />
              ),
          )}
      </List>
      {byPairs && !empty && <PairList form={form} roster={roster} />}
    </div>
  )
}
