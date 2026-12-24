import * as React from "react"

import { reloadOnceForStaleChunk } from "@/lib/reload-once"
import { savedWithin } from "@/lib/storage"

const CHECK_EVERY_MS = 5 * 60_000
const SETTLE_MS = 1_000

/** The build a page runs: Vite names its entry script after its contents. */
function buildOf(doc: Document): string | null {
  return doc.querySelector('script[type="module"][src]')?.getAttribute("src") ?? null
}

async function isOutdated(): Promise<boolean> {
  try {
    const response = await fetch("/index.html", { cache: "no-store" })
    if (!response.ok) return false
    const published = buildOf(new DOMParser().parseFromString(await response.text(), "text/html"))
    return published !== null && published !== buildOf(document)
  } catch {
    return false
  }
}

/**
 * A phone brings an installed app back from memory for days, still running
 * the code it was opened with, so a published fix never reaches it. Each
 * time the app returns to the front this asks which build is published, and
 * swaps it in at the next change of screen: nothing is half-typed there.
 */
export function useAppUpdate(pathname: string): void {
  const outdated = React.useRef(false)

  React.useEffect(() => {
    let checkedAt = Date.now()
    async function check() {
      if (document.visibilityState !== "visible" || outdated.current) return
      if (Date.now() - checkedAt < CHECK_EVERY_MS) return
      checkedAt = Date.now()
      outdated.current = await isOutdated()
    }
    document.addEventListener("visibilitychange", check)
    return () => document.removeEventListener("visibilitychange", check)
  }, [])

  React.useEffect(() => {
    if (!outdated.current) return
    let here = true
    void savedWithin(SETTLE_MS).then((saved) => {
      if (here && saved) reloadOnceForStaleChunk()
    })
    return () => {
      here = false
    }
  }, [pathname])
}
