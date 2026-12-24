import {
  addDoc,
  collection,
  getDocs,
  query,
  serverTimestamp,
  where,
} from "firebase/firestore"

import { escapeHtml, looksLikeEmail, normalizeEmail } from "@/lib/email"
import { auth, db } from "@/lib/firebase"
import { updatePlayer, type PlayerRecord } from "@/lib/players"

/**
 * Send a player invitation via the Firebase "Trigger Email from Firestore"
 * extension. The extension watches the `mail` collection: any document
 * written there triggers an email send using its configured Mailgun/SendGrid
 * key (set up once in the Firebase console).
 *
 * We also stamp the player record so the UI can show "invited <date>" and
 * avoid duplicate sends.
 */
export async function sendPlayerInvite(input: {
  player: PlayerRecord
  email: string
  ownerName: string
  appUrl: string
}): Promise<void> {
  const { player, email, ownerName, appUrl } = input
  const cleanEmail = normalizeEmail(email)
  if (!looksLikeEmail(cleanEmail)) {
    // Reject obvious garbage so we don't poison the /mail queue with
    // unsendable docs (the extension would retry, log, then eventually drop
    // — better to surface the error here).
    throw new Error("Email inválido")
  }
  // The /mail rule requires `_meta.ownerId == request.auth.uid`. We use the
  // CURRENT auth user — not `player.ownerId` — because the rule's job is to
  // make every mail attributable to the signed-in user who triggered it.
  // Without this, a malicious caller could pass a fake `player.ownerId` and
  // impersonate someone else as the mail sender.
  const senderUid = auth.currentUser?.uid
  if (!senderUid) {
    throw new Error("Iniciá sesión para enviar invitaciones")
  }

  const subject = `${ownerName} te invitó a Padel Galaxy`
  const html = `
    <div style="font-family: system-ui, -apple-system, Segoe UI, Roboto, sans-serif; max-width: 560px; margin: 0 auto; padding: 24px;">
      <h2 style="margin: 0 0 16px; font-size: 20px;">Hola ${escapeHtml(player.name)}!</h2>
      <p style="line-height: 1.5; color: #444;">
        ${escapeHtml(ownerName)} te agregó como jugador en <strong>Padel Galaxy</strong> y quiere
        que veas tus resultados y estadísticas históricas.
      </p>
      <p style="line-height: 1.5; color: #444;">
        Creá tu cuenta usando este mismo email (${escapeHtml(cleanEmail)}) y vas a poder ver
        todos los pozos en los que jugaste, tu evolución a lo largo del tiempo y tu ranking.
      </p>
      <p style="margin: 24px 0;">
        <a href="${appUrl}/login?mode=signup"
           style="display: inline-block; background: #5567c5; color: white; padding: 10px 18px; border-radius: 8px; text-decoration: none; font-weight: 600;">
          Crear mi cuenta
        </a>
      </p>
      <p style="font-size: 12px; color: #888; margin-top: 32px;">
        Si no esperabas esta invitación podés ignorar este mail.
      </p>
    </div>
  `.trim()

  // The Trigger Email extension expects this document shape.
  // https://firebase.google.com/docs/extensions/official/firestore-send-email
  await addDoc(collection(db, "mail"), {
    to: cleanEmail,
    message: { subject, html },
    // Metadata required by the /mail rule (ownerId == auth.uid + known kind)
    // so we can audit / debug later. The extension ignores extras.
    _meta: {
      kind: "player-invite",
      ownerId: senderUid,
      playerId: player.id,
      createdAt: serverTimestamp(),
    },
  })

  await updatePlayer(player.id, {
    invitedEmail: cleanEmail,
    invitedAt: Date.now(),
  })
}

/**
 * Find the player record an organizer invited via `sendPlayerInvite`. Used
 * by the sign-up flow to (a) decide whether to bypass the global signups
 * toggle and (b) link the newly created user to the player record.
 *
 * Only unclaimed records count. A user's own self-signup record also
 * carries their email in `invitedEmail`, and without the `linkedUid`
 * filter it could come back first and hide the organizer's invite.
 * If several organizers invited the same email, the first one wins.
 */
export async function findInvitedPlayer(email: string): Promise<PlayerRecord | null> {
  const e = normalizeEmail(email)
  if (!e || !e.includes("@")) return null
  const q = query(
    collection(db, "players"),
    where("invitedEmail", "==", e),
    where("linkedUid", "==", null),
  )
  const snap = await getDocs(q)
  if (snap.empty) return null
  return snap.docs[0].data() as PlayerRecord
}

/**
 * Claim an invited-player record for the just-signed-in user. Sets
 * `linkedUid` so future sessions know the link is established, and clears
 * `invitedAt` so the organizer's UI shows the player as "vinculado"
 * instead of "invitado, esperando". `invitedEmail` is kept for audit.
 *
 * This is what consumes the player-invite — there is no separate
 * "playerInvites" collection; the player record IS the invite.
 */
export async function linkInvitedPlayer(playerId: string, uid: string): Promise<void> {
  await updatePlayer(playerId, {
    linkedUid: uid,
    invitedAt: null,
  })
}
