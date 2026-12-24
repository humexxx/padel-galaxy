import * as React from "react"
import { toast } from "sonner"

import { focusContent, scrollToTop } from "@/components/pozo/content-scroller"
import { DraftPozo } from "@/components/pozo/draft-pozo"
import { FinishedPozo } from "@/components/pozo/finished-pozo"
import { LivePozo } from "@/components/pozo/live-pozo"
import { ResponsiveConfirm } from "@/components/ui/responsive-confirm"
import { useAuth } from "@/contexts/auth-context"
import { syncGroupParticipants } from "@/lib/groups"
import { finishPozo, startPozo } from "@/lib/pozo/factory"
import type { Pozo } from "@/lib/pozo/types"

type Props = {
  pozo: Pozo
  onUpdate: (updater: (current: Pozo) => Pozo) => void
}

/** The three lives of a pozo: to start, in play, finished. */
export function PozoView({ pozo, onUpdate }: Props) {
  const { user, isAdmin } = useAuth()
  // A non-owner non-admin participant can read the pozo (firestore.rules
  // expose it via `linkedUids`) but the rules reject any write. Mirror
  // that here so the UI never offers controls that would fail.
  const canEdit = isAdmin || pozo.ownerId === user?.uid

  // Asked from here and not from the live pozo: the question closes over the
  // podium, and until it has it stops the taps meant for it.
  const [finishing, setFinishing] = React.useState(false)

  function start() {
    onUpdate((p) => startPozo(p))
    scrollToTop()
    focusContent()
  }

  function finish() {
    setFinishing(false)
    if (!finishing || pozo.status === "finished") return
    onUpdate((p) => finishPozo(p))
    scrollToTop()
    focusContent()
    toast.success("Pozo finalizado")
  }

  // Moving a pozo into a group has to carry its linked players into the
  // group's participants too, or they keep reading the pozo but lose the
  // group (Grupos tab, the Historial group column, the group page).
  function changeGroup(groupId: string | undefined) {
    onUpdate((p) => ({ ...p, groupId }))
    toast.success(groupId ? "Grupo actualizado" : "El pozo quedó sin grupo")
    const linked = pozo.linkedUids ?? []
    if (groupId && linked.length > 0) {
      syncGroupParticipants(groupId, linked).catch((err) =>
        console.error("group participants sync failed:", err),
      )
    }
  }
  const onChangeGroup = canEdit ? changeGroup : undefined

  if (pozo.status === "draft") {
    return (
      <DraftPozo
        pozo={pozo}
        onStart={canEdit ? start : undefined}
        onChangeGroup={onChangeGroup}
      />
    )
  }
  return (
    <>
      {pozo.status === "finished" ? (
        <FinishedPozo pozo={pozo} onChangeGroup={onChangeGroup} />
      ) : (
        <LivePozo
          pozo={pozo}
          canEdit={canEdit}
          onUpdate={onUpdate}
          onChangeGroup={onChangeGroup}
          onFinish={canEdit ? () => setFinishing(true) : undefined}
        />
      )}
      <ResponsiveConfirm
        open={finishing && pozo.status !== "finished"}
        onOpenChange={setFinishing}
        title="¿Finalizar el pozo ahora?"
        description="Vas a ver el podio con los resultados cargados hasta el momento. No se puede volver atrás."
        actions={[{ label: "Finalizar pozo", onSelect: finish }]}
      />
    </>
  )
}
