#!/usr/bin/env node
/**
 * Make someone an admin, or take it away.
 *
 *   GOOGLE_APPLICATION_CREDENTIALS=/path/to/serviceAccount.json \
 *     node scripts/set-admin.mjs <email-or-uid> [--remove]
 *
 * The role goes in their profile, like the invitations from /admin, so that
 * "Quitar como admin" there works for them too. Someone made admin by an older
 * version of this script has a claim instead: run it again for them.
 */
import { openAccount } from "./grant-role.mjs"

const { remove, claims, role, save } = await openAccount("set-admin.mjs")

if (role === "superadmin" || claims.superadmin) {
  console.error("Es superadmin. Para bajarlo usá set-superadmin.mjs --remove.")
  process.exit(1)
}
const { admin: _claim, ...others } = claims
await save(remove ? "player" : "admin", others)
