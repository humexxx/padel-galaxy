import { useSearchParams } from "react-router"

import { useRememberedState } from "@/hooks/use-remembered-state"

/**
 * A list's search, that another page's box can send here already filled, as
 * `?q=`. Once it is edited the address no longer says what is being looked
 * for, and a reload would bring the old text back.
 */
export function useAddressSearch(name: string) {
  const [params, setParams] = useSearchParams()
  const [search, setSearch] = useRememberedState(name, params.get("q") ?? "")

  function change(next: string) {
    setSearch(next)
    if (!params.has("q")) return
    setParams(
      (curr) => {
        const rest = new URLSearchParams(curr)
        rest.delete("q")
        return rest
      },
      { replace: true },
    )
  }

  return [search, change] as const
}
