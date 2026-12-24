import { FirebaseError } from "firebase/app"

import { SignupsDisabledError } from "@/contexts/auth-context"
import { looksLikeEmail } from "@/lib/email"

export type LoginMode = "signin" | "signup"

/** Messages by where they go: under a field, or over the main button when
 *  they are about the whole attempt. */
export type LoginProblems = {
  email?: string
  password?: string
  general?: string
  /** Nothing failed, the user changed their mind. */
  cancelled?: string
}

/** Firebase's own minimum. */
const MIN_PASSWORD = 6
export const PASSWORD_RULE = `Usá al menos ${MIN_PASSWORD} caracteres`

const OFFLINE = "Sin conexión. Intentá de nuevo."
const NO_POPUP =
  "Este navegador no deja abrir la ventana de Google. Entrá desde Safari o Chrome, o usá tu email."

// Safari does this when the window took too long to be ready, and then a second
// tap is enough.
const BLOCKED_POPUP =
  "No se abrió la ventana de Google. Tocá de nuevo. Si sigue igual, entrá desde Safari o Chrome, o usá tu email."

const PROBLEMS: Record<string, LoginProblems> = {
  "auth/invalid-email": { email: "Ese email no es válido" },
  "auth/user-not-found": { email: "No existe una cuenta con ese email" },
  "auth/email-already-in-use": { email: "Ya existe una cuenta con ese email" },
  "auth/user-disabled": { email: "Esa cuenta está deshabilitada" },
  // Firebase doesn't say which of the two is wrong, so as not to reveal who
  // has an account.
  "auth/invalid-credential": { password: "Email o contraseña incorrectos" },
  "auth/wrong-password": { password: "Contraseña incorrecta" },
  "auth/weak-password": { password: PASSWORD_RULE },
  "auth/too-many-requests": {
    general: "Hubo demasiados intentos. Esperá unos minutos y probá de nuevo.",
  },
  "auth/account-exists-with-different-credential": {
    general: "Ya tenés una cuenta con ese email. Ingresá con tu contraseña.",
  },
  "auth/popup-closed-by-user": { cancelled: "Cancelaste el ingreso con Google" },
  "auth/popup-blocked": { general: BLOCKED_POPUP },
  // Browsers inside other apps (Instagram, Facebook) end up in one of these.
  "auth/operation-not-supported-in-this-environment": { general: NO_POPUP },
  "auth/web-storage-unsupported": { general: NO_POPUP },
  "auth/network-request-failed": { general: OFFLINE },
  // Firestore's, when it checks whether sign-ups are open.
  unavailable: { general: OFFLINE },
}

/** What can be told before asking the server, or null if all is in order. */
export function checkCredentials(email: string, password: string): LoginProblems | null {
  const problems: LoginProblems = {}
  if (!email.trim()) problems.email = "Escribí tu email"
  else if (!looksLikeEmail(email)) problems.email = "Ese email no es válido"
  if (!password) problems.password = "Escribí tu contraseña"
  else if (password.length < MIN_PASSWORD) problems.password = PASSWORD_RULE
  return problems.email || problems.password ? problems : null
}

export function describeAuthError(err: unknown, method: LoginMode | "google"): LoginProblems {
  const google = method === "google"
  if (err instanceof SignupsDisabledError) {
    return google
      ? { general: "El registro está cerrado y esa cuenta de Google no tiene invitación" }
      : { email: "El registro está cerrado y este email no tiene invitación" }
  }
  const known = err instanceof FirebaseError ? PROBLEMS[err.code] : undefined
  if (known && !google) return known
  if (known?.general || known?.cancelled) return known
  // With Google there's no field to put it under.
  if (known?.email) return { general: known.email }
  console.error("Sign-in failed:", err)
  return {
    general:
      method === "signup"
        ? "No se pudo crear la cuenta. Intentá de nuevo."
        : "No se pudo iniciar sesión. Intentá de nuevo.",
  }
}
