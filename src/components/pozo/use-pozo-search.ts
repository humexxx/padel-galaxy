import * as React from "react"
import { useNavigate } from "react-router"

/** The search at the top of a pozo's page, on wide screens. Its results are
 *  in Historial. */
export function usePozoSearch() {
  const navigate = useNavigate()
  const [value, onChange] = React.useState("")
  return {
    value,
    onChange,
    placeholder: "Buscar por pozo, grupo o jugador",
    wideOnly: true,
    onSubmit(text: string) {
      const q = text.trim()
      if (q) navigate(`/historial?${new URLSearchParams({ q })}`)
    },
  }
}
