/**
 * Publishes the on-screen keyboard on <html>:
 *
 *   data-keyboard="open"   while it really covers part of the page
 *   --keyboard: 370px      how much it covers (unset otherwise)
 *
 * "Really" is the point. It is measured from the viewport, never assumed
 * because a field has focus: a field keeps its focus with no keyboard on
 * screen after Android's back gesture, with a physical keyboard, or when
 * the app comes back from the background. A layout that trusts focus stays
 * in its typing shape then, with the bottom bars missing or adrift.
 *
 * Meant for the app shell, where the document itself never scrolls. That is
 * what lets it undo the other half of the problem: to reveal a field iOS
 * pans the whole page under the keyboard and doesn't always pan it back
 * (WebKit bugs 254861 and 297779).
 */

const TYPING_TYPES = new Set([
  "text", "search", "email", "number", "tel", "url", "password",
  "date", "datetime-local", "month", "time", "week",
])

/** Shorter than any phone keyboard, taller than the browser's own bars. */
const MIN_KEYBOARD_PX = 120

/** How long a keyboard takes to go away once no field needs it. */
const CLOSING_MS = 500

/** Room left around the focused field once the page has shrunk. */
const FIELD_MARGIN_PX = 24

export function isTypingTarget(el: Element | null): boolean {
  if (!el) return false
  if (el instanceof HTMLTextAreaElement) return !el.readOnly && !el.disabled
  if (el instanceof HTMLInputElement) {
    return TYPING_TYPES.has(el.type) && !el.readOnly && !el.disabled
  }
  return el instanceof HTMLElement && el.isContentEditable
}

function closestScroller(el: Element, win: Window): Element | null {
  for (let p = el.parentElement; p; p = p.parentElement) {
    const { overflowY } = win.getComputedStyle(p)
    if ((overflowY === "auto" || overflowY === "scroll") && p.scrollHeight > p.clientHeight) {
      return p
    }
  }
  return null
}

function reveal(el: Element, win: Window) {
  const scroller = closestScroller(el, win)
  if (!scroller) return
  const field = el.getBoundingClientRect()
  const view = scroller.getBoundingClientRect()
  const below = field.bottom + FIELD_MARGIN_PX - view.bottom
  const above = view.top + FIELD_MARGIN_PX - field.top
  if (below > 0) scroller.scrollTop += below
  else if (above > 0) scroller.scrollTop -= above
}

export function watchKeyboard(win: Window = window): () => void {
  const vv = win.visualViewport
  if (!vv) return () => undefined
  const doc = win.document
  const root = doc.documentElement
  let timer: number | null = null
  let settling: number | undefined
  let revealed: Element | null = null

  // Tallest the page has been at this width since a field took the focus.
  // Browsers that shrink the page for the keyboard, instead of covering it, are
  // only noticeable from here. With no field in use there's no keyboard, so a
  // shorter page is a shorter window (a split screen).
  let full = { width: root.clientWidth, height: root.clientHeight }

  /** The document has nowhere to scroll, so any offset is iOS's own pan. It
   *  comes a moment after the keyboard, and Safari tells the document about
   *  it well before the visual viewport. */
  function unpan() {
    if (vv!.scale > 1.01) return
    if (vv!.offsetTop > 0 || win.scrollY > 0) win.scrollTo(0, 0)
  }

  function update() {
    const { clientWidth: width, clientHeight: height } = root
    const field = doc.activeElement
    const wasOpen = root.dataset.keyboard === "open"
    // Between one field and the next the keyboard is still up for a moment.
    const idle = !isTypingTarget(field) && !wasOpen
    if (idle || width !== full.width || height > full.height) {
      full = { width, height }
    }
    // Pinch-zoom shrinks the visual viewport too; the scale undoes that.
    const visible = vv!.height * vv!.scale
    const open = isTypingTarget(field) && full.height - visible >= MIN_KEYBOARD_PX

    if (open) {
      const covered = `${Math.max(0, Math.round(height - visible))}px`
      const resized =
        !wasOpen ||
        root.style.getPropertyValue("--keyboard") !== covered
      if (resized) {
        root.dataset.keyboard = "open"
        root.style.setProperty("--keyboard", covered)
      }
      // Once per field: from there on the user can scroll away from it.
      if (resized || field !== revealed) reveal(field!, win)
      revealed = field
    } else {
      delete root.dataset.keyboard
      root.style.removeProperty("--keyboard")
      revealed = null
      if (wasOpen) {
        win.clearTimeout(settling)
        settling = win.setTimeout(update, CLOSING_MS)
      }
    }
    unpan()
  }

  // Moving between fields blurs one before focusing the next. Looking a
  // task later sees where focus landed, and also lets the tap that caused
  // the blur reach its button before anything moves.
  function updateSoon() {
    if (timer !== null) win.clearTimeout(timer)
    timer = win.setTimeout(() => {
      timer = null
      update()
    }, 0)
  }

  vv.addEventListener("resize", update)
  vv.addEventListener("scroll", update)
  win.addEventListener("scroll", unpan, { passive: true })
  win.addEventListener("pageshow", update)
  doc.addEventListener("focusin", updateSoon)
  doc.addEventListener("focusout", updateSoon)
  doc.addEventListener("visibilitychange", update)
  update()

  return () => {
    vv.removeEventListener("resize", update)
    vv.removeEventListener("scroll", update)
    win.removeEventListener("scroll", unpan)
    win.removeEventListener("pageshow", update)
    doc.removeEventListener("focusin", updateSoon)
    doc.removeEventListener("focusout", updateSoon)
    doc.removeEventListener("visibilitychange", update)
    if (timer !== null) win.clearTimeout(timer)
    win.clearTimeout(settling)
    delete root.dataset.keyboard
    root.style.removeProperty("--keyboard")
  }
}
