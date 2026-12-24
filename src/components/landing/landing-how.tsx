import type * as React from "react"

import { MatchPicture } from "@/components/landing/pictures/match"
import { Picture } from "@/components/landing/pictures/picture"
import { SetupPicture } from "@/components/landing/pictures/setup"
import { PODIUM, ROUND } from "@/components/landing/sample-pozo"
import { SectionTitle } from "@/components/landing/section-title"
import { Podium } from "@/components/pozo/podium"
import { Cookie } from "@/components/ui/empty-state"

export function LandingHow() {
  return (
    <section id="how" className="scroll-mt-8">
      <SectionTitle>Cómo funciona</SectionTitle>
      <ol className="mt-8 grid grid-cols-1 gap-12 sm:mt-12 lg:grid-cols-3 lg:gap-6">
        <Step
          number={1}
          title="Armá el pozo en un minuto"
          text="Elegí quiénes juegan y cuántas canchas hay. La app calcula las rondas y cuánto dura cada partido."
        >
          <SetupPicture />
        </Step>
        <Step
          number={2}
          title="Jugá ronda por ronda"
          text="Todos saben con quién juegan y en qué cancha. Al terminar, cargás los games y pasás a la siguiente."
        >
          <div className="space-y-2">
            <MatchPicture match={ROUND[0]} />
            <MatchPicture match={ROUND[1]} entered={0} />
          </div>
        </Step>
        <Step
          number={3}
          title="Mirá quién ganó"
          text="Cerrá con una final, si querés. Cargás el último resultado y ya están el podio y la tabla."
        >
          <div className="mt-auto rounded-t-[28px] bg-card px-4 pt-6 text-card-foreground">
            <Podium standings={PODIUM} />
          </div>
        </Step>
      </ol>
    </section>
  )
}

function Step({
  number,
  title,
  text,
  children,
}: {
  number: number
  title: string
  text: string
  children: React.ReactNode
}) {
  return (
    <li
      data-reveal
      className="grid grid-cols-1 gap-5 sm:grid-cols-2 sm:items-center sm:gap-10 lg:flex lg:flex-col lg:items-stretch lg:gap-6"
    >
      <Picture className="flex h-80 flex-col overflow-hidden rounded-[28px] bg-muted px-5 pt-6 sm:h-[21.5rem] sm:px-6 lg:px-4 xl:px-6">
        {children}
      </Picture>
      <div>
        <Cookie className="size-12">
          <span className="relative font-rounded text-xl font-medium">{number}</span>
        </Cookie>
        <h3 className="mt-3 text-2xl leading-8 text-balance">{title}</h3>
        <p className="mt-2 text-base text-pretty text-muted-foreground">{text}</p>
      </div>
    </li>
  )
}
