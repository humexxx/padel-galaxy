import * as React from "react"

/** Keeps the screen from turning itself off while `active`. The browser drops
 *  the lock when the page is hidden, so it is asked for again on return. */
export function useWakeLock(active: boolean) {
  React.useEffect(() => {
    if (!active || !("wakeLock" in navigator)) return
    let lock: WakeLockSentinel | null = null
    let done = false
    const request = async () => {
      if (document.visibilityState !== "visible") return
      try {
        const next = await navigator.wakeLock.request("screen")
        if (done) void next.release()
        else lock = next
      } catch {
        // Refused, for example to save battery: the screen turns off as usual.
      }
    }
    void request()
    document.addEventListener("visibilitychange", request)
    return () => {
      done = true
      document.removeEventListener("visibilitychange", request)
      void lock?.release()
    }
  }, [active])
}
