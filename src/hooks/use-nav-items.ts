import * as React from "react"
import { useLocation } from "react-router"

import {
  CalendarMonthIcon,
  GroupIcon,
  HistoryIcon,
  PersonIcon,
  ShieldPersonIcon,
  TrophyIcon,
  type IconComponent,
} from "@/components/icons"
import { useAuth } from "@/contexts/auth-context"
import { useMyPlayer } from "@/hooks/use-players"
import { usePozos } from "@/hooks/use-pozos"

export type NavItem = {
  label: string
  to: string
  icon: IconComponent
  /** Highlighted: the user is somewhere inside this destination. */
  active: boolean
  /** The user is on the destination itself, not on one of its details. */
  current: boolean
  /** Only /pozos carries one — an "active work" indicator. */
  count?: number
}

type Reach = { admin: boolean; superadmin: boolean; playerId: string | null }

const REACH_KEY = "pg.last-destinations"

function lastReach(uid: string | undefined): Reach | null {
  try {
    const saved = JSON.parse(window.localStorage.getItem(REACH_KEY) ?? "null")
    return saved && saved.uid === uid ? saved : null
  } catch {
    return null
  }
}

/**
 * What this account can open. The role and the linked player arrive from
 * Firestore a moment after the app does, and starting without them would
 * move the destinations under the user's thumb. Until then it's what they
 * had last time on this device: only a drawing of the menu, since each
 * screen waits for the real role before letting anyone in.
 */
function useReach(): Reach {
  const { user, isAdmin, isSuperAdmin, roleLoading } = useAuth()
  // Admins own the roster but aren't in it, so this is null for them and
  // they get the full "Jugadores" list instead of "Jugador".
  const { player, hydrated } = useMyPlayer()
  const uid = user?.uid
  const [last] = React.useState(() => lastReach(uid))

  const admin = roleLoading ? (last?.admin ?? isAdmin) : isAdmin
  const superadmin = roleLoading ? (last?.superadmin ?? isSuperAdmin) : isSuperAdmin
  const playerId = hydrated ? (player?.id ?? null) : (last?.playerId ?? null)
  const settled = !roleLoading && hydrated

  React.useEffect(() => {
    if (!uid || !settled) return
    try {
      window.localStorage.setItem(
        REACH_KEY,
        JSON.stringify({ uid, admin, superadmin, playerId }),
      )
    } catch {
      // Blocked storage: the menu fills in when the data arrives.
    }
  }, [uid, settled, admin, superadmin, playerId])

  return { admin, superadmin, playerId }
}

/**
 * The app's destinations, resolved for the current user and route. One
 * hook feeding both the side rail and the phone's navigation bar, so the two
 * can never disagree about what's on the menu — and so the Firestore
 * listeners behind it (pozos, linked player) run once per layout, not
 * once per nav.
 */
export function useNavItems(): NavItem[] {
  const location = useLocation()
  const { admin, superadmin, playerId } = useReach()
  const { pozos } = usePozos({ activeOnly: true })

  const activeCount = pozos.filter((p) => p.status !== "finished").length

  return React.useMemo(() => {
    const base: { label: string; to: string; icon: IconComponent; matchPrefix?: string }[] = [
      { label: "Pozos", to: "/pozos", icon: TrophyIcon, matchPrefix: "/pozos" },
    ]
    // Clases and the roster list are organizer tools — same gate as the
    // route guards, so a cliente never sees a link they can't follow. A
    // cliente gets the singular "Jugador" deep-linked to their own record,
    // and nothing at all until an invite has linked one.
    if (admin) {
      base.push({ label: "Clases", to: "/clases", icon: CalendarMonthIcon })
      base.push({ label: "Jugadores", to: "/jugadores", icon: GroupIcon, matchPrefix: "/jugadores" })
    } else if (playerId) {
      base.push({
        label: "Jugador",
        to: `/jugadores/${playerId}`,
        icon: PersonIcon,
        matchPrefix: "/jugadores",
      })
    }
    base.push({ label: "Historial", to: "/historial", icon: HistoryIcon })
    if (superadmin) base.push({ label: "Admin", to: "/admin", icon: ShieldPersonIcon })

    return base.map(({ matchPrefix, ...item }) => ({
      ...item,
      current: location.pathname === item.to,
      active: matchPrefix
        ? location.pathname === matchPrefix ||
          location.pathname.startsWith(`${matchPrefix}/`)
        : location.pathname === item.to,
      count: item.to === "/pozos" && activeCount > 0 ? activeCount : undefined,
    }))
  }, [admin, superadmin, playerId, location.pathname, activeCount])
}
