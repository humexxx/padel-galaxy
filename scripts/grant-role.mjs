/**
 * Shared by set-admin.mjs and set-superadmin.mjs: the credentials, the user
 * and their profile.
 *
 * A person's access comes from two places, and either is enough for the rules:
 * the claim in their token and `users/{uid}.role`. The app only shows and
 * removes the second one, so the scripts have to keep both in step.
 */
import { cert, initializeApp } from "firebase-admin/app"
import { getAuth } from "firebase-admin/auth"
import { getFirestore } from "firebase-admin/firestore"
import { existsSync, readFileSync } from "node:fs"

function fail(message) {
  console.error(message)
  process.exit(1)
}

export async function openAccount(script) {
  const args = process.argv.slice(2)
  const identifier = args.find((a) => !a.startsWith("--"))
  if (!identifier) fail(`Uso: node scripts/${script} <email-o-uid> [--remove]`)

  const path = process.env.GOOGLE_APPLICATION_CREDENTIALS
  if (!path) {
    fail(
      "GOOGLE_APPLICATION_CREDENTIALS no está seteado.\n" +
        "Generá una clave de cuenta de servicio desde:\n" +
        "  https://console.firebase.google.com/project/_/settings/serviceaccounts/adminsdk\n" +
        "y exportá la ruta del JSON descargado:\n" +
        "  export GOOGLE_APPLICATION_CREDENTIALS=/ruta/al/serviceAccount.json",
    )
  }
  if (!existsSync(path)) fail(`No existe el archivo: ${path}`)
  initializeApp({ credential: cert(JSON.parse(readFileSync(path, "utf8"))) })

  const auth = getAuth()
  const user = await (identifier.includes("@")
    ? auth.getUserByEmail(identifier)
    : auth.getUser(identifier)
  ).catch((err) => fail(`No se encontró a ${identifier}: ${err.message}`))
  const ref = getFirestore().doc(`users/${user.uid}`)
  const role = (await ref.get()).data()?.role
  if (!role) fail(`${identifier} todavía no tiene perfil: tiene que entrar a la app una vez.`)

  return {
    remove: args.includes("--remove"),
    claims: user.customClaims ?? {},
    role,
    async save(nextRole, claims) {
      // The role first: if the second step fails, running it again finishes.
      if (nextRole !== role) await ref.update({ role: nextRole, updatedAt: Date.now() })
      await auth.setCustomUserClaims(user.uid, claims)
      console.log(`✓ ${user.email ?? user.uid}: ${role} → ${nextRole}`)
      console.log("  Para que valga del todo, tiene que cerrar sesión y volver a entrar.")
    },
  }
}
