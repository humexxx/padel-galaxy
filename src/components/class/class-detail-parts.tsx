import type { ClassState } from "@/components/class/agenda-days"
import {
  BlockIcon,
  CheckCircleIcon,
  CheckIcon,
  DeleteIcon,
  EditIcon,
  MoreVertIcon,
  UndoIcon,
} from "@/components/icons"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import type { ClassStatus } from "@/lib/classes"

export function StateBadge({ state }: { state: ClassState }) {
  if (state === "live") return <Badge variant="default">En curso</Badge>
  if (state === "cancelled") return <Badge variant="destructive">Cancelada</Badge>
  if (state === "unmarked") return <Badge variant="muted">Sin marcar</Badge>
  if (state === "done") {
    return (
      <Badge variant="success">
        <CheckIcon />
        Dada
      </Badge>
    )
  }
  return null
}

/** What usually comes next. For a class still to come, nothing does. */
export function NextStep({
  state,
  onSetStatus,
}: {
  state: Exclude<ClassState, "upcoming">
  onSetStatus: (status: ClassStatus) => void
}) {
  if (state === "done" || state === "cancelled") {
    return (
      <Button variant="secondary" onClick={() => onSetStatus("scheduled")}>
        <UndoIcon />
        {state === "done" ? "Marcar como pendiente" : "Reactivar clase"}
      </Button>
    )
  }
  return (
    <Button onClick={() => onSetStatus("done")}>
      <CheckIcon />
      Marcar como dada
    </Button>
  )
}

export function EditButton({ onClick }: { onClick: () => void }) {
  return (
    <Button
      variant="ghost"
      size="icon"
      className="pointer-coarse:size-12"
      aria-label="Editar"
      onClick={onClick}
    >
      <EditIcon />
    </Button>
  )
}

export function MoreMenu({
  state,
  withCancel,
  onSetStatus,
  onDelete,
}: {
  state: ClassState
  /** Cancelling the class goes here too, for lack of a row of its own. */
  withCancel?: boolean
  onSetStatus: (status: ClassStatus) => void
  onDelete: () => void
}) {
  const canMark = state === "upcoming" || state === "cancelled"
  const canCancel = withCancel && state !== "cancelled"
  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        render={
          <Button
            variant="ghost"
            size="icon"
            className="pointer-coarse:size-12"
            aria-label="Más opciones"
          />
        }
      >
        <MoreVertIcon />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-60">
        {canMark && (
          <DropdownMenuItem onClick={() => onSetStatus("done")}>
            <CheckCircleIcon />
            Marcar como dada
          </DropdownMenuItem>
        )}
        {canCancel && (
          <DropdownMenuItem onClick={() => onSetStatus("cancelled")}>
            <BlockIcon />
            Cancelar clase
          </DropdownMenuItem>
        )}
        {(canMark || canCancel) && <DropdownMenuSeparator />}
        <DropdownMenuItem variant="destructive" onClick={onDelete}>
          <DeleteIcon />
          Eliminar
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
