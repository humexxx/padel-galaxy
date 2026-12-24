import { CloseIcon } from "@/components/icons"
import type { PlayerSelection } from "@/components/pozo/player-combobox"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { normalizeName } from "@/lib/players"

/** What the organizer should know about somebody they chose, if anything. */
export function SlotBadge({
  slot,
  repeated,
}: {
  slot: PlayerSelection
  /** Normalized names that are in the list more than once. */
  repeated: ReadonlySet<string>
}) {
  if (repeated.has(normalizeName(slot.name))) {
    return (
      <Badge variant="destructive" data-issue="repeated">
        Repetido
      </Badge>
    )
  }
  return slot.id ? null : <Badge>Nuevo</Badge>
}

export function RemoveButton({ label, onClick }: { label: string; onClick: () => void }) {
  return (
    <Button
      type="button"
      variant="ghost"
      size="icon"
      aria-label={label}
      onClick={onClick}
      className="text-muted-foreground"
    >
      <CloseIcon />
    </Button>
  )
}
