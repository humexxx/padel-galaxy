import { Link } from "react-router"

import { SectionTitle } from "@/components/landing/section-title"
import { BallPlanet } from "@/components/login/ball-planet"
import { Button } from "@/components/ui/button"

export function LandingCta() {
  return (
    <section
      data-reveal
      className="grid grid-cols-1 items-center gap-8 rounded-[28px] bg-court px-6 text-court-foreground py-10 [--surface:var(--court)] sm:p-12 lg:grid-cols-2 lg:p-16"
    >
      <div data-slot="court" className="flex flex-col sm:items-start">
        <SectionTitle>Nos vemos en la cancha</SectionTitle>
        <p className="mt-4 max-w-md text-lg leading-7 text-pretty text-court-foreground/80">
          Con tu cuenta ves los pozos en los que jugás. Para organizar los tuyos, pedile acceso a
          quien administra tu grupo.
        </p>
        <div className="mt-8 flex flex-col gap-2 sm:flex-row">
          <Button asChild size="lg">
            <Link to="/login?mode=signup">Crear cuenta</Link>
          </Button>
          <Button asChild size="lg" variant="ghost" className="px-6">
            <Link to="/login">Ya tengo cuenta</Link>
          </Button>
        </div>
      </div>
      <BallPlanet
        position={0.76}
        className="mx-auto w-full max-w-64 [--gold-foreground:var(--ball)] [--primary:var(--court-foreground)] [--secondary:color-mix(in_srgb,var(--court-foreground)_30%,var(--court))] max-lg:order-first lg:max-w-md"
      />
    </section>
  )
}
