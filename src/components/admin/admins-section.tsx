import * as React from "react"
import { toast } from "sonner"

import { PeopleSection } from "@/components/admin/people-section"
import { PersonRow } from "@/components/admin/person-row"
import { personName } from "@/components/admin/people"
import { PersonRemoveIcon } from "@/components/icons"
import { Badge } from "@/components/ui/badge"
import { DropdownMenuItem } from "@/components/ui/dropdown-menu"
import { ResponsiveConfirm } from "@/components/ui/responsive-confirm"
import { useAuth } from "@/contexts/auth-context"
import { setUserRole, type UserProfile } from "@/lib/user-profile"

type Props = {
  admins: UserProfile[]
  loading: boolean
  /** The list is what a search left of it. */
  filtered: boolean
}

/** Who runs the app. Nobody can remove a superadmin, nor themselves. */
export function AdminsSection({ admins, loading, filtered }: Props) {
  const { user } = useAuth()
  const [removing, setRemoving] = React.useState<UserProfile | null>(null)

  return (
    <>
      <PeopleSection
        title="Administradores"
        count={admins.length}
        loading={loading}
        empty={filtered ? undefined : "Todavía no hay administradores"}
      >
        {admins.map((admin) => {
          const you = admin.uid === user?.uid
          const superadmin = admin.role === "superadmin"
          return (
            <PersonRow
              key={admin.uid}
              person={admin}
              you={you}
              trailing={superadmin && <Badge variant="secondary">Superadmin</Badge>}
              menu={
                !superadmin &&
                !you && (
                  <DropdownMenuItem variant="destructive" onClick={() => setRemoving(admin)}>
                    <PersonRemoveIcon />
                    Quitar como admin
                  </DropdownMenuItem>
                )
              }
            />
          )
        })}
      </PeopleSection>
      <RemoveAdminDialog admin={removing} onClose={() => setRemoving(null)} />
    </>
  )
}

function RemoveAdminDialog({
  admin,
  onClose,
}: {
  admin: UserProfile | null
  onClose: () => void
}) {
  const [busy, setBusy] = React.useState(false)
  // Keep the name on screen while the dialog closes.
  const [shown, setShown] = React.useState(admin)
  if (admin && admin !== shown) setShown(admin)

  async function handleRemove() {
    if (!admin) return
    setBusy(true)
    try {
      await setUserRole(admin.uid, "player")
      onClose()
      toast.success(`${personName(admin)} ya no es admin`)
    } catch (err) {
      console.error("Error demoting admin:", err)
      toast.error("No se pudo cambiar el rol")
    } finally {
      setBusy(false)
    }
  }

  return (
    <ResponsiveConfirm
      open={admin !== null}
      onOpenChange={(open) => !open && onClose()}
      title="¿Quitar como admin?"
      description={
        <>
          <span className="font-medium wrap-anywhere text-foreground">
            {shown && personName(shown)}
          </span>{" "}
          sigue con su cuenta de jugador, pero ya no va a poder crear pozos, clases, jugadores ni
          grupos. Podés volver a darle acceso cuando quieras.
        </>
      }
      busy={busy}
      actions={[
        {
          label: busy ? "Quitando…" : "Quitar como admin",
          destructive: true,
          onSelect: handleRemove,
        },
      ]}
    />
  )
}
