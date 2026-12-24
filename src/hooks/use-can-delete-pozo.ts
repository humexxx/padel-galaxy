import { useAuth } from "@/contexts/auth-context"
import type { Pozo } from "@/lib/pozo/types"

/** The rules let only the owner or an admin delete a pozo. */
export function useCanDeletePozo(): (pozo: Pick<Pozo, "ownerId">) => boolean {
  const { user, isAdmin } = useAuth()
  return (pozo) => isAdmin || pozo.ownerId === user?.uid
}
