import * as React from "react"

import { AddIcon, RemoveIcon } from "@/components/icons"
import { Button } from "@/components/ui/button"
import { cn } from "@/lib/utils"

type Props = {
  value: number
  onChange: (value: number) => void
  min: number
  max: number
  step?: number
  /** Names the pair of buttons: "Canchas", "Calentamiento". */
  label: string
  /** How the number reads: `(n) => \`${n} min\``. */
  format?: (value: number) => string
  disabled?: boolean
  className?: string
}

/** How long a button is held before it repeats, and how fast it does: from
 *  the first interval to the last, each a bit shorter. */
const HOLD_MS = 400
const SLOWEST_MS = 180
const FASTEST_MS = 60
const ACCELERATION = 0.88

/**
 * A small number, set with two thumb-sized buttons, which repeat while they
 * are held. No text field, so no keyboard over half the screen to type a "3".
 */
export function Stepper({
  value,
  onChange,
  min,
  max,
  step = 1,
  label,
  format = String,
  disabled,
  className,
}: Props) {
  const move = (by: number) => {
    const next = Math.min(max, Math.max(min, value + by))
    if (next !== value && !disabled) onChange(next)
  }
  return (
    <div
      role="group"
      aria-label={label}
      data-slot="stepper"
      className={cn("flex items-center gap-1", className)}
    >
      <StepButton
        aria-label={`Menos: ${label}`}
        disabled={disabled}
        atLimit={value <= min}
        onStep={() => move(-step)}
      >
        <RemoveIcon />
      </StepButton>
      <output
        aria-live="polite"
        className="min-w-[min(4rem,18vw)] text-center text-lg font-medium whitespace-nowrap tabular-nums"
      >
        {format(value)}
      </output>
      <StepButton
        aria-label={`Más: ${label}`}
        disabled={disabled}
        atLimit={value >= max}
        onStep={() => move(step)}
      >
        <AddIcon />
      </StepButton>
    </div>
  )
}

function StepButton({
  atLimit,
  disabled,
  onStep,
  ...props
}: {
  atLimit: boolean
  disabled?: boolean
  onStep: () => void
  "aria-label": string
  children: React.ReactNode
}) {
  // The value changes between one repetition and the next.
  const latestStep = React.useRef(onStep)
  React.useEffect(() => {
    latestStep.current = onStep
  })
  const timer = React.useRef<number | undefined>(undefined)
  const repeated = React.useRef(false)

  function release() {
    window.clearTimeout(timer.current)
  }
  function press(e: React.PointerEvent) {
    release()
    repeated.current = false
    if (e.button !== 0) return
    let wait = SLOWEST_MS
    function repeat() {
      repeated.current = true
      latestStep.current()
      wait = Math.max(FASTEST_MS, wait * ACCELERATION)
      timer.current = window.setTimeout(repeat, wait)
    }
    timer.current = window.setTimeout(repeat, HOLD_MS)
  }
  React.useEffect(() => release, [])

  return (
    <Button
      type="button"
      variant="secondary"
      size="icon"
      className="max-w-[48px] shrink-0"
      disabled={disabled || atLimit}
      // At the limit it keeps the focus: the other button is one Tab away.
      focusableWhenDisabled={!disabled}
      onPointerDown={press}
      onPointerUp={release}
      onPointerLeave={release}
      onPointerCancel={release}
      onClick={(e) => {
        // Letting go after a hold is a click too, unlike the keyboard's, whose
        // `detail` is 0.
        const endsHold = repeated.current && e.detail > 0
        repeated.current = false
        if (!endsHold) onStep()
      }}
      {...props}
    />
  )
}
