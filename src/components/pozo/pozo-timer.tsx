import * as React from "react"
import { createPortal } from "react-dom"

import {
  NotificationsActiveIcon,
  NotificationsIcon,
  NotificationsOffIcon,
} from "@/components/icons"
import { useShell } from "@/components/shell/shell-context"
import { Button } from "@/components/ui/button"
import { Progress } from "@/components/ui/progress"
import { useNow } from "@/hooks/use-now"
import { useWakeLock } from "@/hooks/use-wake-lock"
import {
  isTimerAlarmRinging,
  primeTimerAlarm,
  startTimerAlarm,
  stopTimerAlarm,
  subscribeTimerAlarm,
} from "@/lib/alarm"
import { setTimerAlarmEnabled, useTimerAlarmEnabled } from "@/lib/preferences"
import { cn } from "@/lib/utils"
import { formatDuration } from "@/lib/time"

type Props = {
  label: string
  endsAt: number
  /** How long the countdown is in all, for the progress line. */
  durationMs?: number
  /** The warmup takes the whole screen; a match shares it with the scores. */
  variant?: "warmup" | "play"
  /** A second countdown at the end of the line: the whole pozo's, while the
   *  main digits follow the current match. */
  secondary?: { label: string; endsAt: number }
  /** Beep (+ vibrate) when the main countdown hits zero, and keep beeping
   * until it's dealt with. Renders a bell toggle so the feature can be muted
   * from this screen; the preference persists per-device in localStorage. */
  alarm?: boolean
  /** Keep the screen on while the alarm is due: with it off, the phone stops
   *  the page and the alarm would ring late. */
  keepAwake?: boolean
}

const HOUR = 3_600_000
/** How long past the end the screen stays on, for whoever is still playing. */
const AWAKE_AFTER_MS = 5 * 60_000

/**
 * Self-contained timer: owns its own `useNow` subscription so the 1 Hz tick
 * only re-renders THIS component, not the entire parent tree. Pulling the
 * tick up to a parent forced every sibling (MatchCards, StandingsTable, etc.)
 * to re-render 60×/min during a pozo for no useful reason.
 */
export function PozoTimer({
  label,
  endsAt,
  durationMs,
  variant = "play",
  secondary,
  alarm = false,
  keepAwake = false,
}: Props) {
  const now = useNow(1000)
  const remaining = Math.max(0, endsAt - now)
  const ended = remaining === 0
  const warmup = variant === "warmup"

  const alarmEnabled = useTimerAlarmEnabled()
  const ringing = React.useSyncExternalStore(
    subscribeTimerAlarm,
    isTimerAlarmRinging,
    () => false,
  )

  // Fire only on the transition >0 → 0 while mounted. Initializing the ref
  // with the current remaining means a timer that mounts already expired
  // (e.g. reopening a stale pozo) stays silent.
  const prevRemaining = React.useRef(remaining)
  React.useEffect(() => {
    const prev = prevRemaining.current
    prevRemaining.current = remaining
    if (alarm && alarmEnabled && prev > 0 && remaining === 0) {
      startTimerAlarm()
    }
  }, [alarm, alarmEnabled, remaining])

  // Moving on IS the dismissal: "Empezar a jugar" and each round change push
  // endsAt into the future, so the clock leaving zero silences the alarm
  // without anyone having to hunt for a stop button.
  React.useEffect(() => {
    if (remaining > 0) stopTimerAlarm()
  }, [remaining])

  // Muting the bell mid-ring should shut it up now, not just next time.
  React.useEffect(() => {
    if (!alarmEnabled) stopTimerAlarm()
  }, [alarmEnabled])

  // Leaving the pozo (finish, navigate away) must not leave it ringing into
  // an unmounted tree — nothing would be left to stop it.
  React.useEffect(() => () => stopTimerAlarm(), [])

  // The beep is scheduled from a timer callback, which iOS won't accept as a
  // reason to start audio. Piggyback on the touches anywhere on the page to
  // open the context while a gesture is still on the stack. On all of them:
  // a call or a lock stops it again. Not on `pointerdown`, which for a finger
  // doesn't count as a gesture yet.
  React.useEffect(() => {
    if (!alarm || !alarmEnabled) return
    const unlock = () => primeTimerAlarm()
    window.addEventListener("pointerup", unlock)
    window.addEventListener("keydown", unlock)
    return () => {
      window.removeEventListener("pointerup", unlock)
      window.removeEventListener("keydown", unlock)
    }
  }, [alarm, alarmEnabled])

  useWakeLock(keepAwake && alarm && alarmEnabled && now - endsAt < AWAKE_AFTER_MS)

  const tone = ended ? "text-destructive" : warmup ? "text-warning" : "text-success"
  const status = ended ? "Tiempo terminado" : "Tiempo restante"

  return (
    <section
      aria-label="Reloj"
      className={cn(
        "@container relative rounded-[20px] text-card-foreground transition-colors duration-500",
        ended
          ? "bg-destructive-tint"
          : warmup
            ? "bg-warning-tint"
            : "bg-success-tint",
        warmup ? "flex flex-col items-center px-6 py-12 text-center" : "px-4 pt-2 pb-4 sm:pt-3",
      )}
    >
      {/* The clock of a match is one line from `sm` up: time, round, whole pozo, bell. */}
      <div className={warmup ? "contents" : "sm:flex sm:items-center sm:gap-4"}>
        <div
          className={cn(
            "flex items-center justify-between gap-2",
            !warmup && "min-h-10 sm:contents",
          )}
        >
          <p
            className={cn(
              "font-medium",
              warmup ? "text-lg" : "truncate text-sm sm:order-2 sm:flex-1 sm:text-base",
            )}
          >
            {ended && !warmup ? `${label} · ${status}` : label}
          </p>
          {alarm && (
            <Button
              type="button"
              variant="ghost"
              size="icon-sm"
              onClick={() => {
                // Turning the bell back on is itself a gesture — the best moment
                // to unlock audio, and it doubles as a "did that work?" test.
                if (!alarmEnabled) primeTimerAlarm()
                setTimerAlarmEnabled(!alarmEnabled)
              }}
              aria-label={alarmEnabled ? "Silenciar alarma" : "Activar alarma"}
              className={cn(
                "after:absolute after:-inset-1",
                warmup ? "absolute top-3 right-3" : "relative -mr-2 sm:order-4",
              )}
            >
              {alarmEnabled ? <NotificationsIcon /> : <NotificationsOffIcon />}
            </Button>
          )}
        </div>
        <div
          className={cn(
            "flex flex-wrap items-end justify-between gap-x-4 gap-y-1",
            !warmup && "sm:contents",
          )}
        >
          <div className={cn(!warmup && "sm:order-1")}>
            <p
              role="timer"
              className={cn(
                "font-rounded leading-none font-medium tabular-nums transition-colors duration-500",
                tone,
                warmup
                  ? "my-3 text-[min(5.5rem,32cqi)] sm:text-[min(8rem,32cqi)]/none"
                  : remaining >= HOUR
                    ? "text-[min(3.25rem,24cqi)] sm:text-[min(3.25rem,14cqi)]"
                    : "text-[min(3.25rem,32cqi)] sm:text-[min(3.25rem,14cqi)]",
              )}
            >
              {formatDuration(remaining)}
            </p>
            <p className={warmup ? "text-sm" : "sr-only"} aria-live="polite">
              {status}
            </p>
          </div>
          {secondary && (
            <p className="ml-auto shrink-0 text-right text-xs sm:order-3">
              <span className="block">{secondary.label}</span>
              <span className="block text-base leading-5 font-medium tabular-nums">
                {formatDuration(Math.max(0, secondary.endsAt - now))}
              </span>
            </p>
          )}
        </div>
      </div>
      {durationMs !== undefined && durationMs > 0 && (
        <Progress
          aria-label={label}
          value={Math.min(100, Math.max(0, 100 - (remaining / durationMs) * 100))}
          className={cn(tone, warmup ? "mt-8 max-w-64" : "mt-3")}
        />
      )}
      {ringing && <AlarmBar />}
    </section>
  )
}

/**
 * Silences the alarm. On phones it goes to the bottom of the screen, above
 * the page's own button: it gets tapped in a hurry, one-handed, and the
 * clock itself may be scrolled out of view.
 */
function AlarmBar() {
  const shell = useShell()
  const bar = (
    <div
      className={cn(
        "animate-in duration-200 fade-in-0 slide-in-from-bottom-4",
        shell ? "order-first bg-surface-container px-4 pt-3 last:pb-[max(0.75rem,var(--safe-bottom))]" : "mt-4",
      )}
    >
      <Button
        type="button"
        size="lg"
        variant="destructive"
        onClick={stopTimerAlarm}
        className="mx-auto flex w-full max-w-md"
      >
        <NotificationsActiveIcon filled className="animate-pulse" />
        Detener alarma
      </Button>
    </div>
  )
  if (!shell) return bar
  return shell.actions && createPortal(bar, shell.actions)
}
