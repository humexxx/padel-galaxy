import * as React from "react"
import { toast } from "sonner"

import { SendIcon } from "@/components/icons"
import { errorText } from "@/components/player/error-text"
import { Button } from "@/components/ui/button"
import { ResponsiveDialog } from "@/components/ui/responsive-dialog"
import { Spinner } from "@/components/ui/spinner"
import { TextField } from "@/components/ui/text-field"
import { useAuth } from "@/contexts/auth-context"
import { looksLikeEmail } from "@/lib/email"
import { sendPlayerInvite } from "@/lib/invites"
import type { PlayerRecord } from "@/lib/players"

/**
 * The button to email a player the link to create their account, or to send
 * it again, with the dialog it opens.
 */
export function InviteDialog({ player }: { player: PlayerRecord }) {
  const { user } = useAuth()
  const formId = React.useId()
  const inputRef = React.useRef<HTMLInputElement>(null)
  const [open, setOpen] = React.useState(false)
  // As it was when the dialog opened. Sending marks the player as invited
  // before it closes, and it would turn into the other one on its way out.
  const [isResend, setIsResend] = React.useState(false)
  const [typed, setTyped] = React.useState<string | null>(null)
  const [error, setError] = React.useState<string | null>(null)
  const [sending, setSending] = React.useState(false)

  const email = typed ?? player.invitedEmail ?? ""
  const invited = player.invitedAt !== null

  function handleOpenChange(next: boolean) {
    setOpen(next)
    if (next) {
      setIsResend(invited)
      setError(null)
    }
  }

  function fail(message: string) {
    setError(message)
    inputRef.current?.focus()
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (!user || sending) return
    if (!looksLikeEmail(email)) {
      fail(email.trim() ? "Revisá el email, parece incompleto" : "Escribí el email")
      return
    }
    setSending(true)
    try {
      await sendPlayerInvite({
        player,
        email,
        ownerName: user.displayName || user.email || "Padel Galaxy",
        appUrl: window.location.origin,
      })
      toast.success(isResend ? "Invitación reenviada" : "Invitación enviada")
      setOpen(false)
    } catch (err) {
      console.error("Error sending player invite:", err)
      const message = errorText(err, "No se pudo enviar. Probá de nuevo.")
      // A snackbar would cover the button to try again. It's for when they
      // didn't wait and there's no dialog left to say it in.
      if (inputRef.current) fail(message)
      else toast.error(message)
    } finally {
      setSending(false)
    }
  }

  return (
    <ResponsiveDialog
      open={open}
      onOpenChange={handleOpenChange}
      trigger={
        <Button variant="secondary">
          <SendIcon />
          {invited ? "Reenviar invitación" : "Invitar"}
        </Button>
      }
      title={isResend ? "Reenviar invitación" : `Invitar a ${player.name}`}
      description="Le mandamos un email con un link para crear su cuenta y ver sus resultados."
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
            {sending && <Spinner />}
            {sending ? "Enviando…" : isResend ? "Reenviar" : "Enviar"}
          </Button>
        </>
      }
    >
      <form id={formId} noValidate onSubmit={handleSubmit} className="pt-2">
        <TextField
          ref={inputRef}
          label="Email"
          type="email"
          inputMode="email"
          autoComplete="off"
          autoCapitalize="none"
          spellCheck={false}
          enterKeyHint="send"
          autoFocus={!isResend}
          example="nombre@gmail.com"
          supporting="Tiene que crear la cuenta con este mismo email"
          error={error ?? undefined}
          value={email}
          onChange={(e) => {
            setTyped(e.target.value)
            setError(null)
          }}
          readOnly={sending}
        />
      </form>
    </ResponsiveDialog>
  )
}
