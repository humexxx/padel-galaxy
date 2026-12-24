import type * as React from "react"

import { ClockPicture } from "@/components/landing/pictures/clock"
import { PartnersPicture } from "@/components/landing/pictures/partners"
import { Picture } from "@/components/landing/pictures/picture"
import { ScorePadPicture } from "@/components/landing/pictures/score-pad"
import { StandingsPicture } from "@/components/landing/pictures/standings"
import { SectionTitle } from "@/components/landing/section-title"
import { cn } from "@/lib/utils"

export function LandingFeatures() {
  return (
    <section id="features" className="scroll-mt-8">
      <SectionTitle>Vos jugá, la app lleva la cuenta</SectionTitle>
      <ul className="mt-8 grid grid-cols-1 gap-4 sm:mt-12 md:grid-cols-2 lg:gap-6 xl:grid-cols-12">
        <Feature
          wide
          title="Otra pareja en cada ronda"
          text="La app evita repetir compañeros. Elegís si los equipos salen parejos o al azar, o jugás con parejas fijas."
          className="bg-secondary text-secondary-foreground"
        >
          <PartnersPicture />
        </Feature>
        <Feature
          title="Un reloj para todas las canchas"
          text="Cuenta el calentamiento, cada ronda y el pozo entero. Cuando se termina el tiempo, suena una alarma."
          className="bg-success-container text-success-container-foreground"
        >
          <ClockPicture large className="pb-6 lg:pb-8" />
        </Feature>
        <Feature
          title="Resultados con un toque"
          text="Números grandes, un toque por pareja. Se guardan solos y aparecen al momento en los demás celulares."
          className="bg-gold text-gold-foreground"
        >
          <ScorePadPicture />
        </Feature>
        <Feature
          wide
          title="Posiciones al instante"
          text="La tabla cambia con cada resultado. Ordenala por games, partidos ganados o puntos."
          className="bg-bronze text-bronze-foreground"
        >
          <StandingsPicture />
        </Feature>
      </ul>
    </section>
  )
}

function Feature({
  title,
  text,
  wide,
  className,
  children,
}: {
  title: string
  text: string
  /** Takes the larger part of the row, with the picture at the side. */
  wide?: boolean
  className: string
  children: React.ReactNode
}) {
  return (
    <li
      data-reveal
      className={cn(
        "flex flex-col overflow-hidden rounded-[28px]",
        wide ? "xl:col-span-7 xl:grid xl:grid-cols-2" : "xl:col-span-5",
        className,
      )}
    >
      <div className="p-6 lg:p-8">
        <h3 className="text-2xl leading-8 text-balance lg:text-[1.75rem] lg:leading-9">{title}</h3>
        <p className="mt-2 max-w-md text-base text-pretty">{text}</p>
      </div>
      <Picture
        className={cn(
          "mt-auto px-6 lg:px-8",
          wide && "h-72 xl:mt-8 xl:h-auto xl:pl-0 xl:contain-size",
        )}
      >
        {children}
      </Picture>
    </li>
  )
}
