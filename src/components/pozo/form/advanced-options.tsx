import * as React from "react"

import { KeyboardArrowDownIcon, TuneIcon } from "@/components/icons"
import type { PozoFormState } from "@/components/pozo/form/use-pozo-form"
import { List, ListSection, RadioList, SwitchRow } from "@/components/ui/list"
import { scrollBehavior } from "@/lib/motion"
import type { PairingAlgorithm } from "@/lib/pozo/types"
import { cn } from "@/lib/utils"

type AlgorithmOption = { value: PairingAlgorithm; title: string; supporting: string }

const ROTATING_PARTNERS: AlgorithmOption[] = [
  {
    value: "balanced",
    title: "Balanceado",
    supporting: "Los que vienen ganando juegan entre sí, para nivelar",
  },
  {
    value: "random",
    title: "Aleatorio",
    supporting: "Siempre al azar, como en el pozo clásico",
  },
  {
    value: "snake",
    title: "Snake",
    supporting: "El más fuerte juega con el más débil, para que los equipos queden parejos",
  },
]

// The partner is settled, so only who plays against whom is left to decide.
const FIXED_PAIRS: AlgorithmOption[] = [
  {
    value: "balanced",
    title: "Balanceado",
    supporting: "Las parejas que vienen ganando juegan entre sí",
  },
  {
    value: "random",
    title: "Aleatorio",
    supporting: "Cruces al azar, sin repetir rival hasta jugar contra todas",
  },
]

/** How the matches are drawn. Closed, because the defaults suit most pozos;
 *  its row says which ones are set. */
export function AdvancedOptions({ form }: { form: PozoFormState }) {
  const { byPairs, config } = form
  const id = React.useId()
  const rootRef = React.useRef<HTMLDivElement>(null)
  const [open, setOpen] = React.useState(false)
  const algorithms = byPairs ? FIXED_PAIRS : ROTATING_PARTNERS
  const algorithm = algorithms.find((a) => a.value === config.algorithm)

  // It is at the end of the page: opened, most of it would stay out of view.
  React.useEffect(() => {
    if (open) rootRef.current?.scrollIntoView({ block: "nearest", behavior: scrollBehavior() })
  }, [open])

  return (
    <div ref={rootRef} className="scroll-my-4 space-y-8">
      <h2 className="flex rounded-[20px] bg-card text-card-foreground">
        <button
          type="button"
          aria-expanded={open}
          aria-controls={id}
          onClick={() => setOpen(!open)}
          className="flex min-h-18 min-w-0 flex-1 items-center gap-4 rounded-[inherit] px-4 py-3 text-left transition-colors outline-none hover:bg-foreground/5 focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset active:bg-foreground/10"
        >
          <TuneIcon className="shrink-0 text-muted-foreground" />
          <span className="min-w-0 flex-1">
            <span className="block text-base leading-6 font-normal">Opciones avanzadas</span>
            <span className="block text-sm leading-5 font-normal text-muted-foreground">
              {algorithm?.title} · {config.finalRound ? "Con" : "Sin"} ronda final
            </span>
          </span>
          <KeyboardArrowDownIcon
            className={cn(
              "shrink-0 text-muted-foreground transition-transform duration-200 motion-reduce:transition-none",
              open && "rotate-180",
            )}
          />
        </button>
      </h2>

      {open && (
        <div
          id={id}
          className="animate-in space-y-8 duration-200 fade-in-0 slide-in-from-top-2 motion-reduce:animate-none"
        >
          <ListSection
            title={
              byPairs ? "Contra quién juega cada pareja" : "Cómo se arman los partidos siguientes"
            }
          >
            <RadioList
              label={byPairs ? "Cruces" : "Emparejamientos"}
              value={config.algorithm}
              onChange={form.setAlgorithm}
              options={algorithms}
            />
          </ListSection>
          <List>
            {!byPairs && (
              <SwitchRow
                title="Repetir parejas"
                supporting="Si está apagado, se evita que alguien repita compañero"
                checked={config.allowRepeatPairs}
                onCheckedChange={form.setAllowRepeatPairs}
              />
            )}
            <SwitchRow
              title="Ronda final"
              supporting={
                byPairs
                  ? "Una ronda más que define los puestos: 1° contra 2° por el título, 3° contra 4° por el tercero"
                  : "Una ronda más con los mejores juntos: 1° y 4° contra 2° y 3° en la cancha 1, y los 4 siguientes en la 2. Los games suman como siempre."
              }
              checked={config.finalRound ?? false}
              onCheckedChange={form.setFinalRound}
            />
          </List>
        </div>
      )}
    </div>
  )
}
