/**
 * Phones only: while a text field has focus the on-screen keyboard is up,
 * and iOS positions `fixed`/`sticky` bottom bars against a viewport the
 * keyboard has panned. On dismissal WebKit intermittently fails to reset
 * that viewport (WebKit bugs 297779 and 254861), leaving the bars painted —
 * and hit-tested — halfway up the screen, over a score input, until the
 * next scroll.
 *
 * So the bars step aside while typing: `data-keyboard="open"` on <html>
 * drives the CSS that hides the navigation bar and un-sticks the action
 * bar. When the keyboard closes, a one-pixel scroll nudge makes WebKit
 * recompute the fixed/sticky layers in case it left them stale.
 */

const TYPING_TYPES = new Set([
  "text", "search", "email", "number", "tel", "url", "password",
  "date", "datetime-local", "month", "time", "week",
])

export function isTypingTarget(el: Element | null): boolean {
  if (!el) return false
  if (el instanceof HTMLTextAreaElement) return !el.readOnly && !el.disabled
  if (el instanceof HTMLInputElement) {
    return TYPING_TYPES.has(el.type) && !el.readOnly && !el.disabled
  }
  return el instanceof HTMLElement && el.isContentEditable
}

/** One pixel down and back: the cheapest way to make WebKit re-place
 *  fixed and sticky layers without the user noticing. */
export function nudgeScroll(win: Window = window): void {
  win.requestAnimationFrame(() => {
    const { scrollX, scrollY } = win
    win.scrollTo(scrollX, scrollY + 1)
    win.scrollTo(scrollX, scrollY)
  })
}

// Moving between fields fires focusout then focusin. Waiting this long
// before calling the keyboard closed keeps the bars from flickering back
// in between, and lets iOS finish sliding the keyboard away.
const CLOSE_DELAY_MS = 250

export function watchKeyboard(win: Window = window): () => void {
  const doc = win.document
  const root = doc.documentElement
  let closeTimer: number | null = null

  const isOpen = () => root.dataset.keyboard === "open"

  function open() {
    if (closeTimer !== null) {
      win.clearTimeout(closeTimer)
      closeTimer = null
    }
    root.dataset.keyboard = "open"
  }

  function close() {
    closeTimer = null
    if (isTypingTarget(doc.activeElement)) return
    if (!isOpen()) return
    delete root.dataset.keyboard
    nudgeScroll(win)
  }

  function onFocusIn(e: FocusEvent) {
    if (isTypingTarget(e.target as Element)) open()
  }

  function onFocusOut() {
    if (closeTimer !== null) win.clearTimeout(closeTimer)
    closeTimer = win.setTimeout(close, CLOSE_DELAY_MS)
  }

  // The keyboard can also go away without a blur (iOS "Done", or the app
  // coming back from the background). Once the visual viewport is back to
  // full height, heal whatever offset WebKit left behind.
  const vv = win.visualViewport
  function onViewportResize() {
    if (!vv) return
    const full = vv.height >= win.innerHeight - 4
    if (full && vv.offsetTop !== 0) nudgeScroll(win)
  }

  doc.addEventListener("focusin", onFocusIn)
  doc.addEventListener("focusout", onFocusOut)
  vv?.addEventListener("resize", onViewportResize)
  if (isTypingTarget(doc.activeElement)) open()

  return () => {
    doc.removeEventListener("focusin", onFocusIn)
    doc.removeEventListener("focusout", onFocusOut)
    vv?.removeEventListener("resize", onViewportResize)
    if (closeTimer !== null) win.clearTimeout(closeTimer)
    delete root.dataset.keyboard
  }
}
