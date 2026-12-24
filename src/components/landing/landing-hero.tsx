import { Link } from "react-router"

import { LivePozoPicture } from "@/components/landing/pictures/live-pozo"
import { Picture } from "@/components/landing/pictures/picture"
import { Button } from "@/components/ui/button"

export function LandingHero() {
  return (
    <section className="md:grid md:grid-cols-2 md:overflow-hidden md:rounded-[28px] md:bg-secondary md:text-secondary-foreground">
      <div className="flex flex-col pt-6 sm:items-start sm:pt-12 md:justify-center md:py-12 md:pl-10 lg:pl-16">
        <h1 className="text-[2.5rem] leading-[2.875rem] text-balance sm:text-[3.5625rem] sm:leading-16 md:text-[2.75rem] md:leading-[3.125rem] lg:text-[3.25rem] lg:leading-[3.75rem] xl:text-[4rem] xl:leading-[4.5rem]">
          Tu pozo de pádel se organiza solo
        </h1>
        <p className="mt-4 max-w-md text-lg leading-7 text-pretty text-muted-foreground md:text-secondary-foreground xl:mt-6 xl:text-xl xl:leading-8">
          Elegí quiénes juegan. Padel Galaxy arma las parejas, toma el tiempo y lleva las
          posiciones.
        </p>
        <div className="mt-6 flex flex-col gap-2 sm:flex-row md:max-lg:flex-col md:max-lg:items-start xl:mt-8">
          <Button asChild size="lg">
            <Link to="/login?mode=signup">Crear cuenta</Link>
          </Button>
          <Button
            asChild
            size="lg"
            variant="ghost"
            className="px-6 text-primary max-sm:hidden md:max-lg:-ml-6"
          >
            <a href="#how">Ver cómo funciona</a>
          </Button>
        </div>
        <p className="mt-3 text-sm text-balance text-muted-foreground max-sm:text-center md:text-secondary-foreground">
          Se abre en el navegador del celular, la tablet o la compu
        </p>
      </div>
      <Picture className="mt-8 flex h-[27rem] items-start justify-center overflow-hidden rounded-[28px] bg-secondary pt-8 sm:mt-12 sm:h-[34rem] sm:pt-12 md:mt-0 md:h-[36rem] md:rounded-none lg:h-[39rem] lg:pt-14">
        <LivePozoPicture className="[zoom:0.8] sm:[zoom:0.9] md:[zoom:0.85] lg:[zoom:1]" />
      </Picture>
    </section>
  )
}
