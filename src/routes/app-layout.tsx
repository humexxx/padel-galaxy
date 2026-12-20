import * as React from "react"
import { Outlet, useLocation } from "react-router"

import { InstallAppBanner } from "@/components/install-app"
import { MobileTabBar } from "@/components/mobile-tab-bar"
import { NavRail } from "@/components/nav-rail"
import { PageTransition } from "@/components/page-transition"
import { SiteHeader } from "@/components/site-header"
import { StarsBackground } from "@/components/stars-background"
import { VerifyEmailBanner } from "@/components/verify-email-banner"
import { useNavItems } from "@/hooks/use-nav-items"
import { watchKeyboard } from "@/lib/keyboard"

export function AppLayout() {
  const location = useLocation()
  const items = useNavItems()
  React.useEffect(() => watchKeyboard(), [])
  return (
    <StarsBackground className="flex min-h-svh flex-col">
      <SiteHeader />
      <div className="flex flex-1">
        <NavRail items={items} />
        <div className="flex min-w-0 flex-1 flex-col">
          <VerifyEmailBanner />
          <InstallAppBanner />
          {/* Bottom padding clears the phone navigation bar. */}
          <main className="flex-1 pb-(--bottom-nav)">
            <PageTransition key={location.pathname}>
              <Outlet />
            </PageTransition>
          </main>
        </div>
      </div>
      <MobileTabBar items={items} />
    </StarsBackground>
  )
}
