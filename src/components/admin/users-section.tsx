import * as React from "react"
import { toast } from "sonner"

import { clearInvite } from "@/components/admin/invite-admin"
import { PeopleSection } from "@/components/admin/people-section"
import { PersonRow } from "@/components/admin/person-row"
import { personName } from "@/components/admin/people"
import { ShieldPersonIcon } from "@/components/icons"
import { DropdownMenuItem } from "@/components/ui/dropdown-menu"
import { ResponsiveConfirm } from "@/components/ui/responsive-confirm"
import { ACTION_TOAST_MS } from "@/lib/toast"
import { setUserRole, type UserProfile } from "@/lib/user-profile"

type Props = {
  users: UserProfile[]
  loading: boolean
  /** The list is what a search left of it. */
  filtered: boolean
}

/** The players' accounts, to give one of them admin access without typing
 *  their email. */
export function UsersSection({ users, loading, filtered }: Props) {
  const [asking, setAsking] = React.useState<UserProfile | null>(null)

  return (
    <>
      <PeopleSection
        title="Usuarios"
        count={users.length}
        loading={loading}
        empty={filtered ? undefined : "Todavía no se registró ningún jugador"}
        action={
          users.length > 0 && (
            // Lined up over the dates.
            <span className="hidden pr-10 text-sm text-muted-foreground sm:inline">
              Se registró
            </span>
          )
        }
      >
        {users.map((user) => (
          <PersonRow
            key={user.uid}
            person={user}
            trailing={<span className="hidden sm:inline">{registeredOn(user.createdAt)}</span>}
            menu={
              <DropdownMenuItem
                onClick={() => (user.emailVerified === true ? makeAdmin(user) : setAsking(user))}
              >
                <ShieldPersonIcon />
                Hacer admin
              </DropdownMenuItem>
            }
          />
        ))}
      </PeopleSection>
      <UnverifiedAdminDialog user={asking} onClose={() => setAsking(null)} />
    </>
  )
}

/** "23 dic" this year, "29/10/2025" before that. */
function registeredOn(ts: number): string {
  const date = new Date(ts)
  return date.getFullYear() === new Date().getFullYear()
    ? date.toLocaleDateString("es-AR", { day: "numeric", month: "short" })
    : date.toLocaleDateString("es-AR")
}

async function makeAdmin(user: UserProfile) {
  try {
    await setUserRole(user.uid, "admin")
  } catch (err) {
    console.error("Error promoting user to admin:", err)
    toast.error("No se pudo cambiar el rol")
    return
  }
  toast.success(`${personName(user)} ahora es admin`, {
    duration: ACTION_TOAST_MS,
    action: { label: "Deshacer", onClick: () => undoAdmin(user) },
  })
  await clearInvite(user.email)
}

async function undoAdmin(user: UserProfile) {
  try {
    await setUserRole(user.uid, "player")
    toast.success(`${personName(user)} ya no es admin`)
  } catch (err) {
    console.error("Error undoing a promotion:", err)
    toast.error("No se pudo cambiar el rol")
  }
}

/** Anyone could have registered with this address, so giving it admin access
 *  is worth a second look. */
function UnverifiedAdminDialog({
  user,
  onClose,
}: {
  user: UserProfile | null
  onClose: () => void
}) {
  // Keep the address on screen while the dialog closes.
  const [shown, setShown] = React.useState(user)
  if (user && user !== shown) setShown(user)

  return (
    <ResponsiveConfirm
      open={user !== null}
      onOpenChange={(open) => !open && onClose()}
      title="¿Hacer admin a esta cuenta?"
      description={
        <>
          Nadie confirmó todavía que{" "}
          <span className="font-medium wrap-anywhere text-foreground">{shown?.email}</span> sea de
          quien creó la cuenta. Hacela admin solo si sabés quién es.
        </>
      }
      actions={[
        {
          label: "Hacer admin",
          onSelect: () => {
            onClose()
            if (user) void makeAdmin(user)
          },
        },
      ]}
    />
  )
}
