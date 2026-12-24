import { Outlet, useLocation } from "react-router"

import { InstallAppBanner } from "@/components/install-app"
import { PageTransition } from "@/components/page-transition"
import { AppShell } from "@/components/shell/app-shell"
import { VerifyEmailBanner } from "@/components/verify-email-banner"
import { useAppUpdate } from "@/hooks/use-app-update"

export function AppLayout() {
  const { pathname } = useLocation()
  useAppUpdate(pathname)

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
