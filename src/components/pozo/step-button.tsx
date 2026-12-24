import * as React from "react"

import { Button, type ButtonProps } from "@/components/ui/button"
import { cn } from "@/lib/utils"

/** Longer than the gaps in a run of taps. */
const SETTLE_MS = 800

type Props = Omit<ButtonProps, "onClick"> & {
  /** What pressing it leaves behind for good, e.g. "round 2". Left out when it
   *  can be undone. */
  step?: string
  /** How long a step takes to be ready. */
  settleMs?: number
  /** Left out on a submit button. */
  onClick?: () => void
}

/**
 * The main button of a pozo. Most of its steps can't be undone, and it turns
 * into the next one under the same thumb, because of a tap here or of another
 * phone. So each step comes up faded and takes no tap until it has been there
 * for a moment; a tap before that starts the wait again.
 */
export function StepButton({
  step,
  settleMs = SETTLE_MS,
  onClick,
  className,
  ...props
}: Props) {
  const [wait, setWait] = React.useState({ step, over: false, count: 0 })
  if (wait.step !== step) setWait({ step, over: false, count: wait.count + 1 })
  const ready = step === undefined || (wait.step === step && wait.over)

  React.useEffect(() => {
    const id = window.setTimeout(() => setWait((w) => ({ ...w, over: true })), settleMs)
    return () => window.clearTimeout(id)
  }, [wait.count, settleMs])

  return (
    <Button
      size="lg"
      data-step={step}
      aria-disabled={!ready || undefined}
      onClick={(e) => {
        if (ready) {
          onClick?.()
          return
        }
        e.preventDefault()
        setWait((w) => ({ ...w, over: false, count: w.count + 1 }))
      }}
      className={cn(
        "transition-[background-color,box-shadow,color,border-radius,opacity] aria-disabled:pointer-events-auto aria-disabled:opacity-50",
        className,
      )}
      {...props}
    />
  )
}
