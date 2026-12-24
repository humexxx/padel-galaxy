import * as React from "react"
import { useNavigate } from "react-router"

/**
 * The top bar's search on a page with no list of its own to search: Enter takes
 * what was typed to the list that knows how to look for it.
 */
export function useListSearch(list: "/historial" | "/jugadores", placeholder: string) {
  const navigate = useNavigate()
  const [value, setValue] = React.useState("")
  return {
    value,
    onChange: setValue,
    placeholder,
    wideOnly: true,
    onSubmit: (typed: string) => {
      const text = typed.trim()
      if (text) navigate(`${list}?${new URLSearchParams({ q: text })}`)
    },
  }
}
