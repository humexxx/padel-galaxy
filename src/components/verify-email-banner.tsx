import * as React from "react"
import { sendEmailVerification } from "firebase/auth"
import { toast } from "sonner"

import { MailIcon } from "@/components/icons"
import { Button } from "@/components/ui/button"
import { Spinner } from "@/components/ui/spinner"
import { useAuth } from "@/contexts/auth-context"
import { auth } from "@/lib/firebase"
import { cn } from "@/lib/utils"

/**
 * Nudges email/password accounts to verify their address. Until they do,
 * an organizer's invite can't link to them (the rules only trust verified
 * emails), so their history stays empty. Google accounts arrive verified
 * and never see this.
 */
export function VerifyEmailBanner() {
  const { user } = useAuth()
  const [verified, setVerified] = React.useState(false)
  const [busy, setBusy] = React.useState<"resend" | "check" | null>(null)

  const needsVerification =
    user !== null &&
    !user.emailVerified &&
    user.providerData.some((p) => p.providerId === "password") &&
    !verified

  /** Asks the server, and says whether the banner is done. */
  async function refresh(): Promise<boolean> {
    const current = auth.currentUser
    if (!current) return false
    await current.reload()
    if (!current.emailVerified) return false
    // A fresh token carries email_verified, which re-runs the profile
    // sync in the auth context and links any pending invite.
    await current.getIdToken(true)
    setVerified(true)
    toast.success("Email verificado")
    return true
  }

  // Back from the inbox, the link has just been opened: notice it without
  // being told. If it wasn't, or there's no signal, nothing happened.
  const onReturn = React.useEffectEvent(() => {
    if (document.visibilityState === "visible" && busy === null) void refresh().catch(() => {})
  })
  React.useEffect(() => {
    if (!needsVerification) return
    document.addEventListener("visibilitychange", onReturn)
    return () => document.removeEventListener("visibilitychange", onReturn)
  }, [needsVerification])

  if (!needsVerification) return null

  async function resend() {
    const current = auth.currentUser
    if (!current) return
    setBusy("resend")
    try {
      await sendEmailVerification(current, { url: `${window.location.origin}/pozos` })
      toast.success(`Te mandamos el link a ${current.email}`)
    } catch (err) {
      const code = (err as { code?: string }).code
      toast.error(
        code === "auth/too-many-requests"
          ? "Ya te mandamos varios. Esperá unos minutos y revisá spam."
          : "No se pudo enviar el email",
      )
    } finally {
      setBusy(null)
    }
  }

  async function check() {
    if (!auth.currentUser) return
    setBusy("check")
    try {
      if (!(await refresh())) {
        toast.info("Todavía no figura verificado. Abrí el link del email y volvé a intentar.")
      }
    } catch {
      toast.error("No se pudo comprobar. Probá de nuevo.")
    } finally {
      setBusy(null)
    }
  }

  return (
    <section
      data-slot="verify-email-banner"
      aria-label="Verificá tu email"
      className="mx-auto w-full max-w-5xl px-4 pt-2 sm:px-6 sm:pt-4"
    >
      <div className="flex flex-wrap items-center rounded-2xl bg-secondary/60 pr-1 pl-4 text-secondary-foreground sm:min-h-12">
        <MailIcon className="mt-3 mr-3 size-5 shrink-0 sm:mt-0" />
        <p className="min-w-0 flex-1 pt-3 text-sm font-medium sm:pt-0">
          Verificá tu email para ver tu historial
        </p>
        <div className="flex w-full justify-end sm:w-auto">
          <BannerAction
            doing={busy === "resend" && "Enviando"}
            disabled={busy !== null}
            onClick={resend}
          >
            Reenviar email
          </BannerAction>
          <BannerAction
            doing={busy === "check" && "Comprobando"}
            disabled={busy !== null}
            onClick={check}
          >
            Ya lo verifiqué
          </BannerAction>
        </div>
      </div>
    </section>
  )
}

/** A text button that keeps its width while it works. */
function BannerAction({
  doing,
  children,
  ...props
}: {
  doing: string | false
  disabled: boolean
  onClick: () => void
  children: React.ReactNode
}) {
  return (
    <Button variant="ghost" className="relative px-3 text-primary" {...props}>
      <span className={cn(doing && "invisible")}>{children}</span>
      {doing && (
        <span className="absolute inset-0 flex items-center justify-center">
          <Spinner label={doing} />
        </span>
      )}
    </Button>
  )
}
