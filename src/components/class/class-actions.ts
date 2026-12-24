import { toast } from "sonner"

import { classCount } from "@/components/class/agenda-days"
import {
  buildClassesIcs,
  exportableClasses,
  icsFilename,
  openIcs,
} from "@/lib/calendar"
import { setClassStatus, type ClassRecord, type ClassStatus } from "@/lib/classes"
import { ACTION_TOAST_MS } from "@/lib/toast"

function statusMessage(from: ClassStatus, to: ClassStatus): string {
  if (to === "done") return "Clase marcada como dada"
  if (to === "cancelled") return "Clase cancelada"
  return from === "cancelled" ? "Clase reactivada" : "Clase marcada como pendiente"
}

async function saveStatus(id: string, status: ClassStatus): Promise<boolean> {
  try {
    await setClassStatus(id, status)
    return true
  } catch (err) {
    console.error("Error updating class status:", err)
    toast.error("No se pudo actualizar la clase")
    return false
  }
}

/** Any of these can be a slip of the thumb, so all of them can be undone. */
export async function changeStatus(record: ClassRecord, status: ClassStatus): Promise<void> {
  const previous = record.status
  if (!(await saveStatus(record.id, status))) return
  toast.success(statusMessage(previous, status), {
    duration: ACTION_TOAST_MS,
    action: { label: "Deshacer", onClick: () => void saveStatus(record.id, previous) },
  })
}

/** Has to run inside the tap itself: iOS only opens a file from there. */
export function addToCalendar(records: ClassRecord[]): void {
  const exportable = exportableClasses(records)
  if (exportable.length === 0) {
    toast.error("No hay clases para agregar al calendario")
    return
  }
  try {
    const how = openIcs(buildClassesIcs(exportable), icsFilename(exportable))
    // iOS shows its own "Agregar" sheet, so only a download needs a hint
    // about what to do with the file.
    if (how === "downloaded") {
      toast.success(
        exportable.length === 1
          ? "Se descargó la clase. Abrí el archivo para agregarla al calendario."
          : `Se descargaron ${exportable.length} clases. Abrí el archivo para agregarlas al calendario.`,
      )
    }
  } catch (err) {
    console.error("Error exporting classes to calendar:", err)
    toast.error("No se pudo exportar al calendario")
  }
}

export type ExportOption = { label: string; records: ClassRecord[] }

/** What of a class can go to a calendar. Cancelled ones never do, but the
 *  rest of their package still can. */
export function exportOptions(record: ClassRecord, packageClasses: ClassRecord[]): ExportOption[] {
  const alone = exportableClasses([record])
  const together = exportableClasses(packageClasses)
  const options: ExportOption[] = []
  if (alone.length > 0) options.push({ label: "Esta clase", records: alone })
  if (together.length > alone.length) {
    const whole = together.length === packageClasses.length
    options.push({
      label: `El paquete ${whole ? "completo" : "sin las canceladas"} (${classCount(together.length)})`,
      records: together,
    })
  }
  return options
}
