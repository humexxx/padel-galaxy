import * as React from "react"
import { useLocation } from "react-router"

const remembered = new Map<string, unknown>()

/**
 * State that is still there when the user opens something from the page and
 * comes back: what they searched, the filters. It belongs to the visit, like
 * the scroll position: opening the page again from the navigation starts clean.
 */
export function useRememberedState<T>(name: string, initial: T) {
  const { key } = useLocation()
  const id = `${key}:${name}`
  const [value, setValue] = React.useState<T>(() =>
    remembered.has(id) ? (remembered.get(id) as T) : initial,
  )
  React.useEffect(() => {
    remembered.set(id, value)
  }, [id, value])
  return [value, setValue] as const
}
