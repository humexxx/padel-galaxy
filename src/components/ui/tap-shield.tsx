import * as React from "react"

const DOUBLE_TAP_MS = 400

/**
 * Goes inside something that covers the page. If a tap makes it go away, the
 * same spot takes no other for a moment: the second half of a double tap
 * would press whatever the page has right there.
 */
export function TapShield() {
  React.useEffect(() => {
    let lastTap = -Infinity
    function note() {
      lastTap = performance.now()
    }
    document.addEventListener("click", note, true)
    return () => {
      document.removeEventListener("click", note, true)
      const left = lastTap + DOUBLE_TAP_MS - performance.now()
      if (left > 0) shieldFor(left)
    }
  }, [])
  return null
}

// Not rendered by React: whatever was covering the page can take everything
// around it along when it goes.
function shieldFor(ms: number) {
  const shield = document.createElement("div")
  shield.dataset.slot = "tap-shield"
  shield.className = "fixed inset-0 z-60"
  // The focus stays where it is.
  shield.addEventListener("mousedown", (e) => e.preventDefault())
  document.body.append(shield)
  setTimeout(() => shield.remove(), ms)
}
