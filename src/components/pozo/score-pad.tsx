import * as React from "react"
import { createPortal } from "react-dom"

import { useShell } from "@/components/shell/shell-context"
import { PAD_READY_MS, SAVED_READY_MS } from "@/components/pozo/use-ghost-tap-guard"
import { Button } from "@/components/ui/button"
import { useCloseWatcher } from "@/hooks/use-close-watcher"
import { isTypingTarget } from "@/lib/keyboard"
import { cn } from "@/lib/utils"

type Props = {
  /** Identifies the score being typed. A new one starts from single digits. */
  cell: string
  /** Whose games are being entered: "Ana y Bruno". */
  team: string
  value: number | null
  /** The score is part of a saved result, which one key replaces. */
  correcting: boolean
  /** Counts the keys tapped too early. After each one they wait again. */
  waits: { count: number; ms: number }
  onEnter: (games: number) => void
  onClose: () => void
}

/** Whether a key pressed there is meant for something else on the screen. */
function isBusy(target: EventTarget | null): boolean {
  return (
    target instanceof Element &&
    (isTypingTarget(target) ||
      target.closest("[role=dialog], [role=alertdialog], [role=menu], [role=listbox]") !== null)
  )
}

/**
 * The number keys for scores on touch screens, docked under the matches in
 * the app shell's bottom row. One tap per team: every key is a whole
 * result, and "10+" turns the page for the rare longer one.
 *
 * What isn't a number goes at the bottom, over the button that brings the pad
 * up: the second half of a double tap there types nothing.
 *
 * With larger text its size stays in px, or it would push the matches off the
 * screen.
 *
 * It stands in for the phone's own keyboard, which covered half the
 * matches, asked for a precise tap on a small field each time, and on iOS
 * pushed the page around underneath.
 */
export function ScorePad({ cell, team, value, correcting, waits, onEnter, onClose }: Props) {
  const shell = useShell()
  const [tens, setTens] = React.useState(0)
  const [lastCell, setLastCell] = React.useState(cell)
  if (cell !== lastCell) {
    setLastCell(cell)
    setTens(0)
  }
  useCloseWatcher(true, onClose)

  // Coming from a score, some key does end up under the same thumb.
  const [opening] = React.useState({
    count: waits.count,
    ms: correcting ? SAVED_READY_MS : PAD_READY_MS,
  })
  const { count, ms } = waits.count === opening.count ? opening : waits
  const [readyAfter, setReadyAfter] = React.useState<number | null>(null)
  const ready = readyAfter === count
  React.useEffect(() => {
    const id = window.setTimeout(() => setReadyAfter(count), ms)
    return () => window.clearTimeout(id)
  }, [count, ms])

  function enter(games: number) {
    setReadyAfter(count)
    onEnter(games)
  }

  // Tablets with a keyboard, and anyone who gets here by keyboard.
  const latest = React.useRef({ enter, onClose })
  React.useEffect(() => {
    latest.current = { enter, onClose }
  })
  React.useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if (e.defaultPrevented || e.repeat || e.metaKey || e.ctrlKey || e.altKey) return
      if (isBusy(e.target)) return
      if (/^[0-9]$/.test(e.key)) latest.current.enter(Number(e.key))
      else if (e.key === "Escape") latest.current.onClose()
    }
    window.addEventListener("keydown", onKeyDown)
    return () => window.removeEventListener("keydown", onKeyDown)
  }, [])

  // For screen readers, which announce whose games to enter, and because the
  // button that opened the pad may be gone.
  const sectionRef = React.useRef<HTMLElement>(null)
  React.useEffect(() => {
    sectionRef.current?.focus({ preventScroll: true })
  }, [])

  const keys = [1, 2, 3, 4, 5, 6, 7, 8, 9].map((n) => tens * 10 + n)

  // It barely moves as it comes up: the first number may already be on its way
  // to a key.
  const pad = (
    <section
      ref={sectionRef}
      tabIndex={-1}
      data-slot="score-pad"
      aria-label={`Games de ${team}`}
      className="animate-in rounded-t-[28px] bg-surface-container px-[16px] pt-[12px] pb-[max(12px,var(--safe-bottom))] duration-200 ease-out outline-none select-none fade-in-0 slide-in-from-bottom-2"
    >
      <div className="mx-auto max-w-md">
        <div
          data-score-keys
          className={cn(
            "grid grid-cols-3 gap-[8px] transition-opacity duration-150 short:grid-cols-6",
            !ready && "opacity-40",
          )}
        >
          {keys.map((n) => (
            <Key key={n} aria-pressed={value === n} onClick={() => enter(n)}>
              {n}
            </Key>
          ))}
          {tens > 0 ? (
            <Key tonal aria-label="Volver a 0 a 9" onClick={() => setTens(0)}>
              0–9
            </Key>
          ) : (
            <span aria-hidden className="short:hidden" />
          )}
          <Key aria-pressed={value === tens * 10} onClick={() => enter(tens * 10)}>
            {tens * 10}
          </Key>
          <Key
            tonal
            aria-label={`Más de ${tens * 10 + 9}`}
            disabled={tens === 9}
            onClick={() => setTens((t) => t + 1)}
          >
            {tens * 10 + 10}+
          </Key>
        </div>
        <div className="mt-[8px] flex min-h-[min(3.5rem,56px)] items-center justify-between gap-2 pl-2 short:min-h-[min(3rem,48px)]">
          <p aria-live="polite" className="line-clamp-2 min-w-0 text-sm leading-5 text-balance">
            <span className="text-muted-foreground">Games de </span>
            <span className="font-medium">{team}</span>
          </p>
          <Button
            variant="ghost"
            className="text-primary pointer-coarse:h-[48px]"
            onClick={onClose}
          >
            Listo
          </Button>
        </div>
      </div>
    </section>
  )

  if (!shell) return pad
  return shell.actions && createPortal(pad, shell.actions)
}

function Key({
  tonal,
  className,
  ...props
}: React.ComponentProps<"button"> & { tonal?: boolean }) {
  return (
    <button
      type="button"
      className={cn(
        "flex h-[52px] items-center justify-center rounded-full text-[min(1.5rem,32px)] leading-none tabular-nums transition-[border-radius,background-color] duration-150 outline-none focus-visible:ring-2 focus-visible:ring-ring active:rounded-2xl disabled:opacity-40 short:h-[44px]",
        tonal
          ? "text-base font-medium text-primary active:bg-foreground/10"
          : "bg-card active:bg-secondary dark:bg-surface-bright dark:active:bg-secondary",
        props["aria-pressed"] && "bg-secondary text-secondary-foreground dark:bg-secondary",
        className,
      )}
      {...props}
    />
  )
}
