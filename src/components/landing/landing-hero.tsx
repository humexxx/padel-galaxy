import { Link } from "react-router"

import { LivePozoPicture } from "@/components/landing/pictures/live-pozo"
import { Picture } from "@/components/landing/pictures/picture"
import { Button } from "@/components/ui/button"

export function LandingHero() {
  return (
    <section className="overflow-hidden rounded-[28px] bg-court text-court-foreground md:grid md:grid-cols-2">
      <div
        data-slot="court"
        className="flex flex-col px-6 pt-10 sm:items-start sm:px-12 sm:pt-14 md:justify-center md:py-12 md:pr-0 lg:pl-16"
      >
        <h1 className="text-[min(2.5rem,13vw)] leading-[1.1] tracking-tight text-balance sm:text-[3.5rem] sm:leading-15 md:text-[2.75rem] md:leading-12 lg:text-[3.5rem] lg:leading-15 xl:text-[4.5rem] xl:leading-[4.75rem]">
          Tu pozo de pádel se organiza <span className="text-ball">solo</span>
        </h1>
        <p className="mt-4 max-w-md text-lg leading-7 text-pretty text-court-foreground/80 xl:mt-6 xl:text-xl xl:leading-8">
          Elegí quiénes juegan. Padel Galaxy arma las parejas, toma el tiempo y lleva las
          posiciones.
        </p>
        <div className="mt-8 flex flex-col gap-2 sm:flex-row md:max-lg:flex-col md:max-lg:items-start">
          <Button asChild size="lg">
            <Link to="/login?mode=signup">Crear cuenta</Link>
          </Button>
          <Button asChild size="lg" variant="ghost" className="px-6 max-sm:hidden md:max-lg:-ml-6">
            <a href="#how">Ver cómo funciona</a>
          </Button>
        </div>
        <p className="mt-4 text-sm leading-5 text-balance text-court-foreground/80 max-sm:text-center">
          Se abre en el navegador del celular, la tablet o la compu
        </p>
      </div>
      <Picture className="relative flex h-[26rem] items-start justify-center pt-10 sm:h-[34rem] sm:pt-12 md:h-[36rem] lg:h-[40rem] lg:pt-16">
        <CourtLines />
        <LivePozoPicture className="relative [zoom:0.8] max-[22.4rem]:[zoom:0.66] sm:[zoom:0.9] md:[zoom:0.85] lg:[zoom:1]" />
      </Picture>
    </section>
  )
}

/** Half a court, seen from behind its back wall. */
function CourtLines() {
  return (
    <svg
      viewBox="0 0 600 600"
      preserveAspectRatio="xMidYMid slice"
      className="absolute inset-0 size-full overflow-visible fill-none stroke-current opacity-20"
      strokeWidth={3}
    >
      <path d="M150 150H450L590 620H10ZM126 230H474M300 230V480M52 480H548" />
    </svg>
  )
}
