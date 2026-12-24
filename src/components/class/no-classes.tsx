import { classCount, type AgendaTab } from "@/components/class/agenda-days"
import { AddIcon, EventAvailableIcon, HistoryIcon, SearchIcon } from "@/components/icons"
import { Button } from "@/components/ui/button"
import { EmptyState } from "@/components/ui/empty-state"

type Props = {
  tab: AgendaTab
  filtering: boolean
  /** How many the same filters find in the other tab. */
  elsewhere: number
  onClear: () => void
  onCreate: () => void
}

export function NoClasses({ tab, filtering, elsewhere, onClear, onCreate }: Props) {
  if (filtering) {
    return (
      <EmptyState
        icon={SearchIcon}
        title="Ninguna clase coincide"
        action={
          <Button variant="secondary" onClick={onClear}>
            Borrar filtros
          </Button>
        }
      >
        {elsewhere > 0 &&
          (tab === "proximas"
            ? `Entre las pasadas hay ${classCount(elsewhere)}.`
            : `Entre las próximas hay ${classCount(elsewhere)}.`)}
      </EmptyState>
    )
  }
  if (tab === "pasadas") {
    return (
      <EmptyState icon={HistoryIcon} title="Todavía no hay clases pasadas">
        Las que ya diste o pasaron van a aparecer acá.
      </EmptyState>
    )
  }
  return (
    <EmptyState
      icon={EventAvailableIcon}
      title="No tenés clases agendadas"
      action={
        <Button className="hidden sm:inline-flex" onClick={onCreate}>
          <AddIcon />
          Agendar clase
        </Button>
      }
    >
      Agendá la {elsewhere > 0 ? "próxima" : "primera"}: elegí los alumnos, el paquete y los días.
    </EmptyState>
  )
}
