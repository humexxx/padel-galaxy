/** Slower than any stylesheet that is really on its way. */
const GIVE_UP_MS = 10_000

/**
 * Waits for the app's stylesheet, which index.html links at the end of the
 * body: WebKit runs the code without it, and the app would show up raw in
 * place of the start screen. Resolves too if it fails or never comes: an
 * ugly app is better than none.
 */
export function stylesReady(): Promise<void> {
  const link = document.querySelector<HTMLLinkElement>('link[rel="stylesheet"]')
  if (!link || link.sheet || document.readyState === "complete") return Promise.resolve()
  return new Promise((resolve) => {
    const done = () => resolve()
    link.addEventListener("load", done, { once: true })
    link.addEventListener("error", done, { once: true })
    // It may have failed before this code ran, and then only the page's own
    // `load` is still to come.
    window.addEventListener("load", done, { once: true })
    setTimeout(done, GIVE_UP_MS)
  })
}
