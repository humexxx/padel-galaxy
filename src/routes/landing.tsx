import * as React from "react"

import "@/components/landing/landing.css"
import { LandingCta } from "@/components/landing/landing-cta"
import { LandingFeatures } from "@/components/landing/landing-features"
import { LandingFooter } from "@/components/landing/landing-footer"
import { LandingHero } from "@/components/landing/landing-hero"
import { LandingHow } from "@/components/landing/landing-how"
import { LandingNav } from "@/components/landing/landing-nav"
import { LandingClasses, LandingStats } from "@/components/landing/landing-stats"
import { useStatusBarColor } from "@/hooks/use-status-bar-color"

export function LandingPage() {
  useStatusBarColor("landing")
  // A link straight to a section gets here before the page's code does, when
  // the browser finds nothing to scroll to.
  React.useLayoutEffect(() => {
    const target = document.getElementById(window.location.hash.slice(1))
    target?.scrollIntoView({ behavior: "instant" })
  }, [])
  // Where nearly every button here leads.
  React.useEffect(() => {
    import("@/routes/login").catch(() => {})
  }, [])

  return (
    <div data-slot="landing" className="mx-auto w-full max-w-[80rem] px-4 sm:px-6 lg:px-8">
      <LandingNav />
      <main className="space-y-24 sm:space-y-32">
        <LandingHero />
        <LandingHow />
        <LandingFeatures />
        <LandingStats />
        <LandingClasses />
        <LandingCta />
      </main>
      <LandingFooter />
    </div>
  )
}
