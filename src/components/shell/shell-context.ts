import * as React from "react"

/**
 * Where a page hands its bars to the app shell. The bars belong to the page
 * (its title, its save button) but live outside the part that scrolls, so a
 * page renders them into these elements with a portal.
 */
export type Shell = {
  /** The route is one of the navigation's destinations, not a detail of one. */
  topLevel: boolean
  header: HTMLElement | null
  actions: HTMLElement | null
  fab: HTMLElement | null
}

export const ShellContext = React.createContext<Shell | null>(null)

/** Null outside the app shell (landing, login, tests): bars render in place. */
export function useShell(): Shell | null {
  return React.useContext(ShellContext)
}
