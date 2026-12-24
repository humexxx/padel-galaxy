import * as React from "react"
import { useNavigate } from "react-router"
import { toast } from "sonner"

import { DeleteIcon, LogoutIcon } from "@/components/icons"
import { DeleteAccountDialog } from "@/components/settings/delete-account-dialog"
import { List, ListRow, ListSection } from "@/components/ui/list"
import { useAuth } from "@/contexts/auth-context"

export function AccountSection({ email }: { email: string }) {
  const navigate = useNavigate()
  const { signOut } = useAuth()
  const [deleting, setDeleting] = React.useState(false)

  async function handleSignOut() {
    try {
      await signOut()
      navigate("/login", { replace: true })
    } catch {
      toast.error("No se pudo cerrar sesión")
    }
  }

  return (
    <ListSection title="Cuenta">
      <List>
        <ListRow leading={<LogoutIcon />} title="Cerrar sesión" onClick={handleSignOut} />
        <ListRow
          destructive
          leading={<DeleteIcon />}
          title="Eliminar cuenta"
          supporting="No se puede deshacer"
          onClick={() => setDeleting(true)}
        />
      </List>
      <DeleteAccountDialog
        open={deleting}
        onOpenChange={setDeleting}
        email={email}
        onAfterDelete={async () => {
          await signOut().catch(() => undefined)
          navigate("/login", { replace: true })
        }}
        onRequiresRecentLogin={async () => {
          await signOut().catch(() => undefined)
          navigate("/login", { replace: true })
          toast.info("Por seguridad, iniciá sesión de nuevo y volvé a intentar eliminar la cuenta.")
        }}
      />
    </ListSection>
  )
}
