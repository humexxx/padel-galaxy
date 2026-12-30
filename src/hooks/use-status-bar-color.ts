import * as React from "react"
import { useTheme } from "next-themes"

/** Same values as in index.css. `landing` is the page of landing.css. */
const COLORS = {
  light: { page: "#f0f4f9", bar: "#e4eaf3", landing: "#ffffff" },
  dark: { page: "#131314", bar: "#282a2c", landing: "#131314" },
}

/**
 * The colour of the strip with the clock, where the browser takes it from
 * `theme-color`. On its own it is the page's (see theme-provider.tsx); this
 * is for an app bar that has another one, or a page over that bar.
 */
export function useStatusBarColor(tone: "page" | "bar" | "landing" | null) {
  const { resolvedTheme } = useTheme()
  React.useEffect(() => {
    if (!tone) return
    const metas = [...document.querySelectorAll('meta[name="theme-color"]')]
    const before = metas.map((meta) => meta.getAttribute("content") ?? "")
    const color = COLORS[resolvedTheme === "dark" ? "dark" : "light"][tone]
    for (const meta of metas) meta.setAttribute("content", color)
    return () => metas.forEach((meta, i) => meta.setAttribute("content", before[i]))
  }, [tone, resolvedTheme])
}

/**
 * iOS 26 doesn't read `theme-color`: the strip continues the background of
 * whatever is `sticky` at the top edge, and WebKit looks at it when an element
 * starts or stops being that, not when its colour changes.
 */
export function useStatusBarFollows(header: HTMLElement | null, tinted: boolean) {
  const { resolvedTheme } = useTheme()
  React.useEffect(() => {
    if (header) stickAgain(header)
  }, [header, tinted, resolvedTheme])
}

function stickAgain(header: HTMLElement) {
  header.style.position = "relative"
  // Reading the layout makes the change real before it's undone.
  header.getBoundingClientRect()
  header.style.position = ""
}
