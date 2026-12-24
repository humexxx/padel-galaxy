import * as React from "react"
import {
  GoogleAuthProvider,
  createUserWithEmailAndPassword,
  getAdditionalUserInfo,
  onIdTokenChanged,
  sendEmailVerification,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut as fbSignOut,
  updateProfile,
  type User,
} from "firebase/auth"

import { auth } from "@/lib/firebase"
import { googleNeedsWarmUp, warmUpGoogle } from "@/lib/google-popup"
import { findInvite } from "@/lib/admin-invites"
import { findInvitedPlayer } from "@/lib/invites"
import { getAppSettings } from "@/lib/settings"
import {
  ensureUserProfile,
  subscribeUserProfile,
  type UserRole,
} from "@/lib/user-profile"

export class SignupsDisabledError extends Error {
  constructor() {
    super("El registro de cuentas está deshabilitado.")
    this.name = "SignupsDisabledError"
  }
}

export type AuthState = {
  user: User | null
  /** True if the user can do admin things (admin OR superadmin). */
  isAdmin: boolean
  /** True ONLY for the top tier — manage other admins, /admin access. */
  isSuperAdmin: boolean
  /** The user's role from their `/users/{uid}` doc, or null while loading. */
  role: UserRole | null
  loading: boolean
  /**
   * True while a signed-in user's role is still unknown — no admin claim
   * and the profile doc hasn't arrived. Admins promoted through an invite
   * have no claim, so role-gated screens must wait on this rather than
   * on `loading` or they flash "Acceso restringido".
   */
  roleLoading: boolean
  /** The window for Google would be blocked if it opened now. */
  googleLoading: boolean
  signInWithEmail: (email: string, password: string) => Promise<void>
  signUpWithEmail: (email: string, password: string, displayName?: string) => Promise<void>
  signInWithGoogle: () => Promise<void>
  signOut: () => Promise<void>
}

const AuthContext = React.createContext<AuthState | null>(null)

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = React.useState<User | null>(null)
  // Claim-derived flags. These come from the JWT and authorize the user
  // EVEN IF the Firestore doc hasn't loaded yet — important so e.g. the
  // /admin guard doesn't bounce a superadmin on first paint.
  const [claimAdmin, setClaimAdmin] = React.useState(false)
  const [claimSuperAdmin, setClaimSuperAdmin] = React.useState(false)
  const [docRole, setDocRole] = React.useState<UserRole | null>(null)
  // uid whose profile snapshot has arrived; compared against the current
  // user so a stale value can't count for the next account.
  const [profileLoadedFor, setProfileLoadedFor] = React.useState<string | null>(null)
  const [loading, setLoading] = React.useState(true)
  const [googleLoading, setGoogleLoading] = React.useState(googleNeedsWarmUp)
  // While a new account may still be turned away, its profile isn't written:
  // it would outlive the account, and inviting that person would find it.
  const vetting = React.useRef<Promise<boolean>>(Promise.resolve(true))

  // Listen to auth state. On every sign-in we also call ensureUserProfile —
  // it's idempotent, so re-runs across page loads are cheap (single read +
  // maybe a single write if mirrored fields drifted).
  React.useEffect(() => {
    const unsub = onIdTokenChanged(auth, async (next) => {
      setUser(next)
      if (next) {
        const token = await next.getIdTokenResult().catch(() => null)
        if (!token) {
          // Offline it can't be renewed, and waiting for it would leave the
          // start screen up. With the signal it is, and brings us here again.
          setLoading(false)
          return
        }
        const claims = {
          admin: token.claims.admin === true,
          superadmin: token.claims.superadmin === true,
        }
        setClaimAdmin(claims.admin)
        setClaimSuperAdmin(claims.superadmin)
        // Fire-and-forget — the subscription below will pick up the role
        // change once the doc is written. Errors logged but not thrown,
        // since they shouldn't block sign-in.
        const saveProfile = async () => {
          if (!(await vetting.current) || auth.currentUser?.uid !== next.uid) return
          await ensureUserProfile({
            uid: next.uid,
            email: next.email ?? "",
            displayName: next.displayName ?? "",
            // From the token, not `next.emailVerified`: the rules compare the
            // mirrored value against the token claim, and right after a user
            // verifies the two can disagree until the token refreshes.
            emailVerified: token.claims.email_verified === true,
            claims,
          })
        }
        saveProfile().catch((err) => console.error("ensureUserProfile failed:", err))
      } else {
        setClaimAdmin(false)
        setClaimSuperAdmin(false)
        setDocRole(null)
      }
      setLoading(false)
    })
    return unsub
  }, [])

  const signedOut = !loading && user === null
  React.useEffect(() => {
    if (!signedOut || !googleNeedsWarmUp()) return
    let current = true
    const warmUp = async () => {
      setGoogleLoading(true)
      const ready = await warmUpGoogle(auth)
      if (!current) return
      setGoogleLoading(false)
      if (ready) window.removeEventListener("online", warmUp)
    }
    window.addEventListener("online", warmUp)
    void warmUp()
    return () => {
      current = false
      window.removeEventListener("online", warmUp)
    }
  }, [signedOut])

  // Subscribe to the user's profile doc to track role changes in real
  // time (e.g. superadmin promotes them in another tab → role updates
  // here without a refresh).
  React.useEffect(() => {
    if (!user) {
      setDocRole(null)
      return
    }
    const uid = user.uid
    const unsub = subscribeUserProfile(uid, (profile) => {
      setDocRole(profile?.role ?? null)
      setProfileLoadedFor(uid)
    })
    return unsub
  }, [user])

  const signInWithEmail = React.useCallback(async (email: string, password: string) => {
    await signInWithEmailAndPassword(auth, email, password)
  }, [])

  /** Runs a sign-up that may end in `SignupsDisabledError`. */
  const vet = React.useCallback(async (signUp: () => Promise<void>) => {
    let settle: (accepted: boolean) => void = () => {}
    vetting.current = new Promise((resolve) => (settle = resolve))
    try {
      await signUp()
    } catch (err) {
      if (err instanceof SignupsDisabledError) settle(false)
      throw err
    } finally {
      settle(true)
    }
  }, [])

  const signUpWithEmail = React.useCallback(
    (email: string, password: string, displayName?: string) => vet(async () => {
      const settings = await getAppSettings()
      // Create the user first — both invite checks (admin + player) require
      // auth context to read Firestore. We delete the account after the
      // fact if it turns out the user wasn't allowed in. The Auth API
      // doesn't give us a "dry run" mode, so this is the cleanest path.
      const cred = await createUserWithEmailAndPassword(auth, email, password)
      if (!settings.signupsEnabled) {
        const allowed = await hasAnyInvite(cred.user.email ?? "")
        if (!allowed) {
          await rollbackUser(cred.user)
          throw new SignupsDisabledError()
        }
      }
      if (displayName) await updateProfile(cred.user, { displayName })
      // Invites only link to a verified address, so an email/password
      // account has to prove it owns the inbox. Google accounts arrive
      // verified. Non-fatal: the in-app banner offers a resend.
      await sendEmailVerification(cred.user, {
        url: `${window.location.origin}/pozos`,
      }).catch((err) => console.error("sendEmailVerification failed:", err))
    }),
    [vet],
  )

  const signInWithGoogle = React.useCallback(() => vet(async () => {
    const provider = new GoogleAuthProvider()
    provider.setCustomParameters({ prompt: "select_account" })
    // The popup opens first, synchronously inside the click: Safari blocks
    // popups that open after an awaited network call.
    const cred = await signInWithPopup(auth, provider)
    const info = getAdditionalUserInfo(cred)
    if (!info?.isNewUser) return
    const settings = await getAppSettings()
    if (!settings.signupsEnabled) {
      // Last-chance check: this email might have an admin or player invite.
      // If neither, roll back the freshly-created Auth user.
      const allowed = await hasAnyInvite(cred.user.email ?? "")
      if (!allowed) {
        await rollbackUser(cred.user)
        throw new SignupsDisabledError()
      }
    }
  }), [vet])

  const signOut = React.useCallback(async () => {
    await fbSignOut(auth)
  }, [])

  // Effective admin/superadmin: claim wins, doc fills in the gap. This
  // ordering means a superadmin claim grants admin even if the doc
  // hasn't loaded yet (avoids permission flicker).
  const isSuperAdmin = claimSuperAdmin || docRole === "superadmin"
  const isAdmin = claimAdmin || claimSuperAdmin || docRole === "admin" || docRole === "superadmin"
  // Surface a single canonical role — prefer the doc (source of truth)
  // but fall back to claim while the doc loads.
  const role: UserRole | null = docRole ?? (
    claimSuperAdmin ? "superadmin" : claimAdmin ? "admin" : null
  )
  const roleLoading =
    user !== null &&
    !claimAdmin &&
    !claimSuperAdmin &&
    profileLoadedFor !== user.uid

  const value = React.useMemo<AuthState>(
    () => ({
      user,
      isAdmin,
      isSuperAdmin,
      role,
      loading,
      roleLoading,
      googleLoading,
      signInWithEmail,
      signUpWithEmail,
      signInWithGoogle,
      signOut,
    }),
    [
      user,
      isAdmin,
      isSuperAdmin,
      role,
      loading,
      roleLoading,
      googleLoading,
      signInWithEmail,
      signUpWithEmail,
      signInWithGoogle,
      signOut,
    ],
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export function useAuth(): AuthState {
  const ctx = React.useContext(AuthContext)
  if (!ctx) throw new Error("useAuth must be used within an AuthProvider")
  return ctx
}

/**
 * True if `email` is allowed to register even when the global signups
 * toggle is OFF. Two reasons we'd allow:
 *
 *   1. There's a pending `adminInvites/{email}` doc — superadmin invited
 *      this person to become an admin.
 *   2. There's a `players/{playerId}` doc with matching invitedEmail —
 *      an organizer invited this person to claim a player record.
 *
 * Both checks run in parallel for speed (Promise.all) since each is a
 * single round trip.
 */
async function hasAnyInvite(email: string): Promise<boolean> {
  if (!email) return false
  const [adminInv, playerInv] = await Promise.all([
    findInvite(email).catch(() => null),
    findInvitedPlayer(email).catch(() => null),
  ])
  return Boolean(adminInv || playerInv)
}

/**
 * Delete the just-created auth user when we decide they shouldn't have
 * been allowed in. Falls back to signing out if delete fails (so we at
 * least don't leave them in a half-signed-in state).
 */
async function rollbackUser(user: User): Promise<void> {
  try {
    await user.delete()
  } catch (err) {
    console.error("Failed to roll back disallowed signup:", err)
    await fbSignOut(auth)
  }
}
