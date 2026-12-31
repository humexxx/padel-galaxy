import { Outlet, useLocation } from "react-router"

import { InstallAppBanner } from "@/components/install-app"
import { MergedAccount } from "@/components/merged-account"
import { PageTransition } from "@/components/page-transition"
import { AppShell } from "@/components/shell/app-shell"
import { VerifyEmailBanner } from "@/components/verify-email-banner"
import { useAuth } from "@/contexts/auth-context"
import { useAppUpdate } from "@/hooks/use-app-update"
import { useMyPlayer } from "@/hooks/use-players"

export function AppLayout() {
  const { pathname } = useLocation()
  useAppUpdate(pathname)
  const { isAdmin, roleLoading } = useAuth()
  const { player } = useMyPlayer()

  if (player?.mergedInto && !isAdmin && !roleLoading) return <MergedAccount email={player.mergedEmail ?? null} />

  return (
    <AppShell>
      <VerifyEmailBanner />
      <InstallAppBanner />
      <PageTransition key={pathname}>
        <Outlet />
      </PageTransition>
    </AppShell>
  )
}
