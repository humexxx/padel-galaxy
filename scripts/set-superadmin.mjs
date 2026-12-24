#!/usr/bin/env node
/**
 * Make someone a superadmin, or take it away.
 *
 * Superadmin is the top tier: can manage other admins, can do anything an
 * admin can, and is the only one allowed into /admin.
 *
 *   GOOGLE_APPLICATION_CREDENTIALS=/path/to/serviceAccount.json \
 *     node scripts/set-superadmin.mjs <email-or-uid> [--remove]
 *
 * With --remove they stay an admin; set-admin.mjs --remove takes that too.
 */
import { openAccount } from "./grant-role.mjs"

const { remove, claims, role, save } = await openAccount("set-superadmin.mjs")

if (remove) {
  const { admin: _admin, superadmin: _superadmin, ...others } = claims
  await save(role === "superadmin" || claims.superadmin ? "admin" : role, others)
} else {
  await save("superadmin", { ...claims, admin: true, superadmin: true })
}
