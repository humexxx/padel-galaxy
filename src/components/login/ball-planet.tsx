import type { CSSProperties } from "react"

import { cn } from "@/lib/utils"
import "./ball-planet.css"

const RING = { cx: 240, cy: 180, rx: 200, ry: 56 }
const left = `${RING.cx - RING.rx} ${RING.cy}`
const right = `${RING.cx + RING.rx} ${RING.cy}`
const arc = `A${RING.rx} ${RING.ry} 0 0 1`
const SPARKLE = "M12 2Q13 11 22 12Q13 13 12 22Q11 13 2 12Q11 11 12 2Z"

/**
 * A padel ball as a ringed planet, with a smaller one travelling along the
 * ring to `position`: from 0, the left end, to 1, the right one. Flat, so it
 * needs to know the surface it lies on: `--surface`.
 */
export function BallPlanet({ position, className }: { position: number; className?: string }) {
  return (
    <svg
      aria-hidden
      data-slot="ball-planet"
      viewBox="40 36 400 276"
      style={{ "--orbit": `${180 - position * 180}deg` } as CSSProperties}
      className={cn("overflow-visible fill-none", className)}
    >
      <g transform="rotate(-20 240 180)">
        <path d={`M${left}${arc} ${right}`} strokeWidth={10} className="stroke-secondary" />
      </g>
      <circle cx={240} cy={180} r={108} className="fill-gold dark:fill-gold-foreground" />
      <g transform="rotate(24 240 180)" strokeWidth={8} className="stroke-(--surface)">
        <path d="M157.5 111C200 150 200 210 157.5 249" />
        <path d="M322.5 111C280 150 280 210 322.5 249" />
      </g>
      <g transform="rotate(-20 240 180)">
        <path
          d={`M${right}${arc} ${left}`}
          strokeWidth={10}
          strokeLinecap="round"
          className="stroke-primary"
        />
        <circle
          data-moon
          cx={RING.cx}
          cy={RING.cy}
          r={24}
          strokeWidth={8}
          className="fill-primary stroke-(--surface)"
        />
      </g>
      <path d={SPARKLE} transform="translate(52 40) scale(1.5)" className="fill-secondary" />
      <path
        d={SPARKLE}
        transform="translate(404 280) scale(1.1)"
        className="fill-gold dark:fill-gold-foreground"
      />
    </svg>
  )
}
