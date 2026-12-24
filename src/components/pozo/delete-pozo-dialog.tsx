import * as React from "react"
import { toast } from "sonner"

import { ResponsiveConfirm } from "@/components/ui/responsive-confirm"
import { removePozo } from "@/lib/storage"
import type { Pozo } from "@/lib/pozo/types"

type Props = {
  /** The pozo to delete. Null closes the dialog. */
  pozo: Pick<Pozo, "id" | "name"> | null
  onClose: () => void
  /** Runs right before deleting, for a page that is about to lose its pozo. */
  onDelete?: () => void
}

/** Asks before deleting a pozo, and only reports success once Firestore has
 *  accepted it. */
export function DeletePozoDialog({ pozo, onClose, onDelete }: Props) {
  const [busy, setBusy] = React.useState(false)
  // Keep the name on screen while the dialog closes.
  const [shown, setShown] = React.useState(pozo)
  if (pozo && pozo !== shown) setShown(pozo)

  async function handleDelete() {
    if (!pozo) return
    setBusy(true)
    onDelete?.()
    try {
      await removePozo(pozo.id)
      onClose()
      toast.success("Pozo eliminado")
    } catch (err) {
      console.error("Error deleting pozo:", err)
      toast.error("No se pudo eliminar el pozo")
    } finally {
      setBusy(false)
    }
  }

  return (
    <ResponsiveConfirm
      open={pozo !== null}
      onOpenChange={(open) => !open && onClose()}
      title="¿Eliminar pozo?"
      description={
        <>
          Se borran todos los partidos y resultados de{" "}
          <span className="font-medium text-foreground">{shown?.name}</span>. No se puede deshacer.
        </>
      }
      busy={busy}
      actions={[
        {
          label: busy ? "Eliminando…" : "Eliminar pozo",
          destructive: true,
          onSelect: handleDelete,
        },
      ]}
    />
  )
}
