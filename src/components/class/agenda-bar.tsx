import { ChevronLeftIcon, ChevronRightIcon } from "@/components/icons"
import { Button } from "@/components/ui/button"

type Props = {
  /** The one being read. */
  month: string
  /** The days the arrows lead to. Missing past the last class on that side. */
  previous?: string
  next?: string
  onSelect: (day: string) => void
  onToday: () => void
  /** Icon buttons, at the end. */
  children?: React.ReactNode
}

/** Where the agenda is and how to move it, in one line over it, as in
 *  Calendar on the web. */
export function AgendaBar({ month, previous, next, onSelect, onToday, children }: Props) {
  return (
    <div className="flex min-h-12 items-center">
      <Button variant="outline" className="pointer-coarse:h-12" onClick={onToday}>
        Hoy
      </Button>
      <Button
        variant="ghost"
        size="icon"
        className="ml-3 pointer-coarse:size-12"
        aria-label="Mes anterior"
        disabled={!previous}
        focusableWhenDisabled
        onClick={() => previous && onSelect(previous)}
      >
        <ChevronLeftIcon />
      </Button>
      <Button
        variant="ghost"
        size="icon"
        className="pointer-coarse:size-12"
        aria-label="Mes siguiente"
        disabled={!next}
        focusableWhenDisabled
        onClick={() => next && onSelect(next)}
      >
        <ChevronRightIcon />
      </Button>
      <p className="ml-3 min-w-0 flex-1 truncate text-[1.375rem] leading-7">{month}</p>
      {children}
    </div>
  )
}
