import { GroupsIcon, MailIcon, ShowChartIcon, type IconComponent } from "@/components/icons"
import { AgendaPicture } from "@/components/landing/pictures/agenda"
import { Picture } from "@/components/landing/pictures/picture"
import { PlayerPicture } from "@/components/landing/pictures/player"
import { SectionTitle } from "@/components/landing/section-title"

const KEPT: { icon: IconComponent; title: string; text: string }[] = [
  {
    icon: ShowChartIcon,
    title: "Cómo viene cada jugador",
    text: "Pozos, podios, puesto promedio y un gráfico de un pozo al otro.",
  },
  {
    icon: GroupsIcon,
    title: "La tabla de tu grupo",
    text: "Suma los pozos del mes, del trimestre o del año, con un gráfico para comparar jugadores.",
  },
  {
    icon: MailIcon,
    title: "Cada uno con su cuenta",
    text: "Invitá a tus jugadores por email y ven sus resultados en su celular.",
  },
]

export function LandingStats() {
  return (
    <section
      id="stats"
      className="grid scroll-mt-8 grid-cols-1 gap-10 lg:grid-cols-2 lg:items-center lg:gap-16"
    >
      <div>
        <SectionTitle>Todo queda guardado</SectionTitle>
        <ul className="mt-8 space-y-6">
          {KEPT.map(({ icon: Icon, title, text }) => (
            <li key={title} className="flex gap-4">
              <span className="flex size-12 shrink-0 items-center justify-center rounded-full bg-secondary text-secondary-foreground">
                <Icon />
              </span>
              <div>
                <h3 className="text-lg leading-6 font-medium">{title}</h3>
                <p className="mt-1 text-base text-pretty text-muted-foreground">{text}</p>
              </div>
            </li>
          ))}
        </ul>
      </div>
      <Picture
        data-reveal
        data-panel
        className="rounded-[28px] bg-(--panel) px-4 py-6 sm:p-10 lg:order-first"
      >
        <PlayerPicture />
      </Picture>
    </section>
  )
}

export function LandingClasses() {
  return (
    <section
      id="classes"
      className="grid scroll-mt-8 grid-cols-1 gap-10 lg:grid-cols-2 lg:items-center lg:gap-16"
    >
      <div>
        <SectionTitle>¿También das clases?</SectionTitle>
        <p className="mt-4 max-w-lg text-lg leading-7 text-pretty text-muted-foreground">
          Agendá clases sueltas o paquetes de 3 y 5, para 1 a 4 alumnos. Si alguien no puede, movés
          o cancelás ese día y el resto queda igual. También las podés pasar al calendario del
          teléfono.
        </p>
      </div>
      <Picture
        data-reveal
        data-panel
        className="rounded-[28px] bg-(--panel) px-4 py-6 sm:p-10"
      >
        <AgendaPicture />
      </Picture>
    </section>
  )
}
