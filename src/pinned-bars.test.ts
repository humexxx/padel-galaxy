import { describe, expect, it } from "vitest"

/**
 * On iPhones, whatever is `fixed` or `sticky` to the browser's viewport ends
 * up in the middle of the screen: iOS moves the page under it when the
 * keyboard opens. The bars are rows of the shell instead (see
 * components/shell/app-shell.tsx). Only layers that cover the whole screen
 * for a moment may be `fixed`.
 */
const LAYERS = [
  "./components/ui/sheet.tsx",
  "./components/ui/dialog.tsx",
  "./components/ui/tap-shield.tsx",
  "./components/shell/navigation-drawer.tsx",
]
const STATUS_BAR_COLOUR = "./components/shell/app-shell.tsx"

const files = import.meta.glob<string>(
  ["./**/*.{ts,tsx,css}", "!./**/*.test.*", "!./lib/pozo/**"],
  { query: "?raw", import: "default", eager: true },
)

function code(source: string) {
  return source.replace(/\/\*[\s\S]*?\*\//g, "").replace(/(^|\s)\/\/.*$/gm, "$1")
}

function filesWith(pattern: RegExp) {
  return Object.keys(files)
    .filter((path) => pattern.test(code(files[path])))
    .sort()
}

const pinnedWith = (position: string) =>
  new RegExp(`["'\`\\s:!]${position}!?(?=["'\`\\s;])|position:\\s*["']?${position}`)

describe("nothing is pinned to the browser's viewport", () => {
  it("reads the source", () => {
    expect(Object.keys(files).length).toBeGreaterThan(200)
  })

  it("keeps `fixed` to the layers over the whole screen", () => {
    expect(filesWith(pinnedWith("fixed"))).toEqual([...LAYERS].sort())
  })

  it("keeps `sticky` to the header that colours the iPhone's status bar", () => {
    expect(filesWith(pinnedWith("sticky"))).toEqual([STATUS_BAR_COLOUR])
  })

  it("measures the screen with dvh or svh, which follow the browser's own bars", () => {
    expect(filesWith(/\b\d+vh\b|\bh-screen\b/)).toEqual([])
  })
})
