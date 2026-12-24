import { personName } from "@/components/admin/people"
import { createInvite, deleteInvite, findInvite } from "@/lib/admin-invites"
import { looksLikeEmail } from "@/lib/email"
import { findUserByEmail, setUserRole } from "@/lib/user-profile"

export type InviteResult =
  | { status: "promoted"; name: string }
  | { status: "invited"; email: string }
  /** The invitation counts, but its email didn't go out. */
  | { status: "mail-failed"; email: string }
  | { status: "rejected"; reason: string }

export const MAIL_FAILED =
  "La invitación quedó creada, pero no se pudo enviar el email. Revisá que la extensión Trigger Email esté configurada."

const rejected = (reason: string): InviteResult => ({ status: "rejected", reason })

/**
 * Makes whoever owns this address an admin: at once when they already have
 * an account, otherwise by inviting them. Throws when it couldn't be done
 * and trying again makes sense.
 */
export async function inviteAdmin(typed: string, invitedBy: string): Promise<InviteResult> {
  const email = typed.trim()
  if (!email) return rejected("Escribí el email de la persona")
  if (!looksLikeEmail(email)) return rejected("Ese email no parece válido")

  const account = await findUserByEmail(email)
  if (account) {
    if (account.uid === invitedBy) return rejected("Ese es tu propio email")
    if (account.role === "superadmin") return rejected("Ya es superadmin")
    if (account.role === "admin") return rejected("Ya es administrador")
    // Only a verified address proves the account belongs to the person who
    // was typed. Anyone can register an unverified account under a coach's
    // email before the coach does.
    if (account.emailVerified !== true) {
      return rejected(
        "Esta cuenta todavía no verificó su email. Pedile que lo verifique o hacela admin desde la lista de usuarios.",
      )
    }
    await setUserRole(account.uid, "admin")
    await clearInvite(email)
    return { status: "promoted", name: personName(account) }
  }

  // Inviting again would overwrite the pending invitation without a word.
  if (await findInvite(email)) {
    return rejected("Ya tiene una invitación pendiente. Podés reenviarla desde la lista.")
  }
  return sendInvite(email, invitedBy)
}

/** Creates the invitation, or sends a pending one again. */
export async function sendInvite(email: string, invitedBy: string): Promise<InviteResult> {
  try {
    await createInvite({ email, invitedBy })
    return { status: "invited", email }
  } catch (err) {
    if (err instanceof Error && err.message === "invite-created-but-mail-failed") {
      return { status: "mail-failed", email }
    }
    throw err
  }
}

/** Someone who is an admin by now has nothing left to accept. The invitation
 *  would only clutter the list, so failing to remove it is harmless. */
export async function clearInvite(email: string): Promise<void> {
  try {
    if (await findInvite(email)) await deleteInvite(email)
  } catch (err) {
    console.error("Error clearing a used admin invite:", err)
  }
}
