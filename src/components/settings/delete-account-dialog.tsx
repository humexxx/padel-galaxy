import * as React from "react"
import { FirebaseError } from "firebase/app"
import { deleteUser } from "firebase/auth"
import { toast } from "sonner"

import { Button } from "@/components/ui/button"
import { ResponsiveDialog } from "@/components/ui/responsive-dialog"
import { Spinner } from "@/components/ui/spinner"
import { TextField } from "@/components/ui/text-field"
import { useAuth } from "@/contexts/auth-context"
import { deleteUserProfile } from "@/lib/user-profile"

/** Firebase requires a sign-in within ~5 minutes to delete a login. */
const RECENT_LOGIN_MS = 4 * 60 * 1000

/**
 * Destructive section: account deletion. Two-step flow:
 *   1. Delete the user's profile doc (`/users/{uid}`). MUST happen while
 *      auth user still exists, otherwise `isOwner(uid)` returns false.
 *   2. Call `deleteUser(auth.currentUser)`. On
 *      `auth/requires-recent-login` we punt back to the caller to sign
 *      out + redirect to login for re-auth.
 *
 * Pozos/players/groups owned by this user are NOT cascaded — that needs a
 * Cloud Function (onAuthDelete) for atomicity + admin permissions.
 */
export function DeleteAccountDialog({
  open,
  onOpenChange,
  email,
  onAfterDelete,
  onRequiresRecentLogin,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  email: string
  onAfterDelete: () => Promise<void>
  onRequiresRecentLogin: () => Promise<void>
}) {
  const { user } = useAuth()
  const [confirmText, setConfirmText] = React.useState("")
  const [left, setLeft] = React.useState(false)
  const [deleting, setDeleting] = React.useState(false)

  const canDelete = confirmText.trim().toLowerCase() === email.toLowerCase()

  function handleOpenChange(next: boolean) {
    if (deleting) return
    onOpenChange(next)
    if (next) return
    setConfirmText("")
    setLeft(false)
  }

  async function handleDelete() {
    if (!user || !canDelete) return
    // Firebase only deletes a login that signed in within the last few
    // minutes. Check first: deleting the profile and then failing on the
    // login would leave an account that comes back as a plain player (an
    // admin who got the role from an invite would lose it).
    const lastSignIn = Date.parse(user.metadata.lastSignInTime ?? "")
    if (!(Date.now() - lastSignIn < RECENT_LOGIN_MS)) {
      onOpenChange(false)
      await onRequiresRecentLogin()
      return
    }
    setDeleting(true)
    try {
      await deleteUserProfile(user.uid)
      await deleteUser(user)
      toast.success("Cuenta eliminada")
      onOpenChange(false)
      await onAfterDelete()
    } catch (err) {
      if (err instanceof FirebaseError && err.code === "auth/requires-recent-login") {
        onOpenChange(false)
        await onRequiresRecentLogin()
        return
      }
      console.error("Error deleting account:", err)
      toast.error(
        err instanceof Error
          ? `No se pudo eliminar la cuenta: ${err.message}`
          : "No se pudo eliminar la cuenta",
      )
    } finally {
      setDeleting(false)
    }
  }

  return (
    <ResponsiveDialog
      open={open}
      onOpenChange={handleOpenChange}
      title="¿Eliminar tu cuenta?"
      description={
        <span className="block space-y-2 text-pretty">
          <span className="block">
            Se borran tu perfil y tu acceso a Padel Galaxy. No se puede deshacer.
          </span>
          <span className="block">
            Tus pozos y jugadores quedan sin dueño y un admin puede borrarlos.
          </span>
        </span>
      }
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
          <Button variant="destructive" onClick={handleDelete} disabled={!canDelete || deleting}>
            {deleting && <Spinner />}
            {deleting ? "Eliminando…" : "Eliminar definitivamente"}
          </Button>
        </>
      }
    >
      <TextField
        className="pt-2"
        type="email"
        inputMode="email"
        autoComplete="off"
        autoCapitalize="none"
        autoCorrect="off"
        spellCheck={false}
        enterKeyHint="done"
        label="Tu email"
        example={email}
        supporting={
          <>
            Para confirmar, escribí{" "}
            <span className="font-medium wrap-anywhere text-foreground">{email}</span>
          </>
        }
        error={
          left && confirmText.trim() && !canDelete ? (
            <span className="wrap-anywhere">No coincide con {email}</span>
          ) : undefined
        }
        value={confirmText}
        onChange={(e) => {
          setConfirmText(e.target.value)
          setLeft(false)
        }}
        onBlur={() => setLeft(true)}
        onKeyDown={(e) => {
          if (e.key === "Enter") e.currentTarget.blur()
        }}
        disabled={deleting}
      />
    </ResponsiveDialog>
  )
}
