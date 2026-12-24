import * as React from "react"
import { toast } from "sonner"

import { ChoiceTiles } from "@/components/settings/choice-tiles"
import { CourtSide } from "@/components/settings/court-side"
import { ListSection } from "@/components/ui/list"
import { useAuth } from "@/contexts/auth-context"
import { PREFERRED_SIDE_LABELS, saveUserProfile, type PreferredSide } from "@/lib/user-profile"

/** In the order they are on the court, seen by the player: revés on the
 *  left, drive on the right. */
const SIDES: { value: PreferredSide; label: string; supporting: string }[] = [
  { value: "reves", label: "Revés", supporting: "Izquierda" },
  { value: "any", label: "Cualquiera", supporting: "Los dos lados" },
  { value: "drive", label: "Drive", supporting: "Derecha" },
]

// One snackbar however many times they change their mind.
const TOAST = { id: "preferred-side" }

/** `saved` is null until the profile arrives. */
export function SideSection({ saved }: { saved: PreferredSide | null }) {
  const { user } = useAuth()
  const noteId = React.useId()
  // What was just tapped, while it is being saved. It shows at once, and if
  // it can't be saved the profile's own value is back.
  const [pending, setPending] = React.useState<PreferredSide | null>(null)
  const latest = React.useRef<PreferredSide | null>(null)

  async function choose(side: PreferredSide) {
    if (!user) return
    latest.current = side
    setPending(side)
    try {
      await saveUserProfile({ uid: user.uid, preferredSide: side })
      if (latest.current === side) toast.success("Cambios guardados", TOAST)
    } catch (err) {
      console.error("Error saving profile:", err)
      if (latest.current === side) toast.error("No se pudo guardar", TOAST)
    } finally {
      // A second tap may be on its way: that one decides what is shown.
      if (latest.current === side) setPending(null)
    }
  }

  return (
    <ListSection title="Lado preferido">
      <ChoiceTiles
        label="Lado preferido"
        describedBy={noteId}
        value={pending ?? saved}
        onChange={choose}
        disabled={saved === null}
        choices={SIDES.map((side) => ({
          ...side,
          name: PREFERRED_SIDE_LABELS[side.value],
          visual: <CourtSide side={side.value} />,
        }))}
      />
      <p id={noteId} className="px-4 text-xs text-muted-foreground">
        Va a servir para armar parejas de drive y revés
      </p>
    </ListSection>
  )
}
