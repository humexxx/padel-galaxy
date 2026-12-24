import * as React from "react"

export function useNow(intervalMs: number = 1000) {
  const [now, setNow] = React.useState(() => Date.now())
  React.useEffect(() => {
    const tick = () => setNow(Date.now())
    const id = window.setInterval(tick, intervalMs)
    // The phone stops the interval with the screen off: back the next day,
    // "Hoy" would still be yesterday until its next turn.
    const onVisible = () => {
      if (document.visibilityState === "visible") tick()
    }
    document.addEventListener("visibilitychange", onVisible)
    return () => {
      window.clearInterval(id)
      document.removeEventListener("visibilitychange", onVisible)
    }
  }, [intervalMs])
  return now
}
