import * as React from "react"
import { toast } from "sonner"

import { inviteAdmin, MAIL_FAILED } from "@/components/admin/invite-admin"
import { SendIcon } from "@/components/icons"
import { Button } from "@/components/ui/button"
import { ResponsiveDialog } from "@/components/ui/responsive-dialog"
import { Spinner } from "@/components/ui/spinner"
import { TextField } from "@/components/ui/text-field"
import { useAuth } from "@/contexts/auth-context"

type Props = {
  open: boolean
  onOpenChange: (open: boolean) => void
  /** What is typed so far. It outlives the dialog: closing it by accident
   *  loses nothing. */
  email: string
  onEmailChange: (email: string) => void
}

export function InviteAdminDialog({ open, onOpenChange, email, onEmailChange }: Props) {
  const { user } = useAuth()
  const [error, setError] = React.useState<string | null>(null)
  const [sending, setSending] = React.useState(false)
  const inputRef = React.useRef<HTMLInputElement>(null)
  const formId = React.useId()

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (!user || sending) return
    setSending(true)
    try {
      const result = await inviteAdmin(email, user.uid)
      if (result.status === "rejected") {
        fail(result.reason)
        return
      }
      if (result.status === "promoted") toast.success(`${result.name} ahora es admin`)
      else if (result.status === "invited") toast.success(`Invitación enviada a ${result.email}`)
      else toast.warning(MAIL_FAILED)
      onEmailChange("")
      handleOpenChange(false)
    } catch (err) {
      console.error("Error creating admin invite:", err)
      fail("No se pudo crear la invitación. Probá de nuevo.")
    } finally {
      setSending(false)
    }
  }

  /** In a snackbar when they didn't wait and there's no dialog left to say it in. */
  function fail(message: string) {
    if (!inputRef.current) {
      toast.error(message)
      return
    }
    setError(message)
    inputRef.current.focus()
  }

  function handleOpenChange(next: boolean) {
    onOpenChange(next)
    if (!next) setError(null)
  }

  return (
    <ResponsiveDialog
      open={open}
      onOpenChange={handleOpenChange}
      title="Invitar administrador"
      description="Va a poder crear pozos, clases y jugadores."
      footer={
        <>
          <Button
            type="button"
            variant="ghost"
            className="hidden text-primary sm:inline-flex"
            onClick={() => handleOpenChange(false)}
          >
            Cancelar
          </Button>
          <Button type="submit" form={formId} disabled={sending}>
            {sending ? <Spinner /> : <SendIcon />}
            Invitar
          </Button>
        </>
      }
    >
      <form id={formId} noValidate onSubmit={handleSubmit} className="pt-2">
        <TextField
          ref={inputRef}
          autoFocus
          // Two lines of help, or of error: the sheet keeps its height.
          className="min-h-23"
          label="Email"
          type="email"
          autoComplete="off"
          autoCapitalize="none"
          spellCheck={false}
          enterKeyHint="send"
          example="persona@ejemplo.com"
          value={email}
          onChange={(e) => {
            onEmailChange(e.target.value)
            setError(null)
          }}
          error={error}
          supporting="Si ya tiene cuenta, pasa a ser admin en el momento. Si no, le mandamos una invitación."
        />
      </form>
    </ResponsiveDialog>
  )
}
