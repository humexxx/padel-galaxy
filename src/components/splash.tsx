import * as React from "react"

import { LogoMark } from "@/components/brand-logo"

/**
 * The start screen of index.html, where its styles are, for as long as there
 * is no page to show. React replaces that one with this one, and nobody
 * should notice.
 */
export function Splash() {
  // Its bar goes on from where the other one was.
  const [elapsed] = React.useState(() => Math.round(performance.now()))
  return (
    <div
      className="splash"
      role="status"
      aria-label="Cargando"
      style={{ "--elapsed": `${elapsed}ms` } as React.CSSProperties}
    >
      <LogoMark />
    </div>
  )
}
