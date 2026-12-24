import * as React from "react"
import { toast } from "sonner"

import { classCount, packageOf } from "@/components/class/agenda-days"
import { ResponsiveConfirm } from "@/components/ui/responsive-confirm"
import {
  deleteClass,
  deleteClassPackage,
  sessionLabel,
  studentsLabel,
  type ClassRecord,
} from "@/lib/classes"

type Props = {
  /** The class to delete. Null closes the dialog. */
  record: ClassRecord | null
  /** The whole agenda, where the rest of its package is. */
  classes: ClassRecord[]
  onClose: () => void
}

/** Asks before deleting a class, and whether the rest of its package goes too. */
export function DeleteClassDialog({ record, classes, onClose }: Props) {
  const [busy, setBusy] = React.useState(false)
  // As it was when asked: the classes are gone from the agenda a moment
  // before the dialog is gone from the screen.
  const [asked, setAsked] = React.useState<{ record: ClassRecord; packageSize: number } | null>(
    null,
  )
  if (record && record !== asked?.record) {
    setAsked({ record, packageSize: packageOf(record, classes).length })
  }
  const shown = asked?.record

  async function run(action: () => Promise<unknown>, message: string) {
    setBusy(true)
    try {
      await action()
      toast.success(message)
      onClose()
    } catch (err) {
      console.error("Error deleting class:", err)
      toast.error("No se pudo eliminar")
    } finally {
      setBusy(false)
    }
  }

  return (
    <ResponsiveConfirm
      open={record !== null}
      onOpenChange={(open) => !open && onClose()}
      title="¿Eliminar clase?"
      description={
        shown && (
          <>
            Clase de{" "}
            <span className="font-medium text-foreground">{studentsLabel(shown.students)}</span>
            {sessionLabel(shown) && ` · ${sessionLabel(shown)}`}. No se puede deshacer.
          </>
        )
      }
      busy={busy}
      actions={
        shown
          ? [
              {
                label: "Eliminar esta clase",
                destructive: true,
                onSelect: () => run(() => deleteClass(shown.id), "Clase eliminada"),
              },
              ...(asked.packageSize > 1
                ? [
                    {
                      label: `Eliminar el paquete completo (${classCount(asked.packageSize)})`,
                      destructive: true,
                      onSelect: () =>
                        run(() => deleteClassPackage(shown.packageId), "Paquete eliminado"),
                    },
                  ]
                : []),
            ]
          : []
      }
    />
  )
}
