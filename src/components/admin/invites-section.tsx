import * as React from "react"
import { toast } from "sonner"

import { MAIL_FAILED, sendInvite } from "@/components/admin/invite-admin"
import { inviteStatus } from "@/components/admin/people"
import { PeopleSection } from "@/components/admin/people-section"
import { Email, RowMenu } from "@/components/admin/person-row"
import { CancelIcon, MailIcon, SendIcon } from "@/components/icons"
import { DropdownMenuItem, DropdownMenuSeparator } from "@/components/ui/dropdown-menu"
import { ListRow } from "@/components/ui/list"
import { ResponsiveConfirm } from "@/components/ui/responsive-confirm"
import { useAuth } from "@/contexts/auth-context"
import { deleteInvite, type AdminInvite } from "@/lib/admin-invites"
import type { UserProfile } from "@/lib/user-profile"

type Props = {
  invites: AdminInvite[]
  /** To tell who already registered and is only missing the verified email. */
  accounts: UserProfile[]
}

/** Who was invited to be an admin and hasn't become one yet. Takes no room
 *  when there's nobody. */
export function InvitesSection({ invites, accounts }: Props) {
  const { user } = useAuth()
  const [cancelling, setCancelling] = React.useState<AdminInvite | null>(null)

  async function resend(invite: AdminInvite) {
    if (!user) return
    const email = invite.emailDisplay || invite.email
    try {
      const result = await sendInvite(email, user.uid)
      if (result.status === "mail-failed") toast.warning(MAIL_FAILED)
      else toast.success(`Invitación reenviada a ${email}`)
    } catch (err) {
      console.error("Error resending invite:", err)
      toast.error("No se pudo reenviar la invitación")
    }
  }

  return (
    <>
      <PeopleSection title="Invitaciones pendientes" count={invites.length}>
        {invites.map((invite) => (
          <ListRow
            key={invite.email}
            leading={
              <span className="flex size-10 items-center justify-center rounded-full bg-secondary text-secondary-foreground">
                <MailIcon className="size-5" />
              </span>
            }
            title={<Email>{invite.emailDisplay || invite.email}</Email>}
            supporting={inviteStatus(
              invite,
              accounts.find((account) => account.email === invite.email),
            )}
            action={
              <RowMenu name={invite.emailDisplay || invite.email}>
                <DropdownMenuItem onClick={() => resend(invite)}>
                  <SendIcon />
                  Reenviar invitación
                </DropdownMenuItem>
                <DropdownMenuSeparator />
                <DropdownMenuItem variant="destructive" onClick={() => setCancelling(invite)}>
                  <CancelIcon />
                  Cancelar invitación
                </DropdownMenuItem>
              </RowMenu>
            }
          />
        ))}
      </PeopleSection>
      <CancelInviteDialog invite={cancelling} onClose={() => setCancelling(null)} />
    </>
  )
}

function CancelInviteDialog({
  invite,
  onClose,
}: {
  invite: AdminInvite | null
  onClose: () => void
}) {
  const [busy, setBusy] = React.useState(false)
  // Keep the address on screen while the dialog closes.
  const [shown, setShown] = React.useState(invite)
  if (invite && invite !== shown) setShown(invite)

  async function handleCancel() {
    if (!invite) return
    setBusy(true)
    try {
      await deleteInvite(invite.email)
      onClose()
      toast.success("Invitación cancelada")
    } catch (err) {
      console.error("Error revoking invite:", err)
      toast.error("No se pudo cancelar la invitación")
    } finally {
      setBusy(false)
    }
  }

  return (
    <ResponsiveConfirm
      open={invite !== null}
      onOpenChange={(open) => !open && onClose()}
      title="¿Cancelar la invitación?"
      description={
        <>
          <span className="font-medium wrap-anywhere text-foreground">
            {shown?.emailDisplay || shown?.email}
          </span>{" "}
          ya no va a ser admin cuando se registre. Podés volver a invitar cuando quieras.
        </>
      }
      cancelLabel="Volver"
      busy={busy}
      actions={[
        {
          label: busy ? "Cancelando…" : "Cancelar invitación",
          destructive: true,
          onSelect: handleCancel,
        },
      ]}
    />
  )
}
