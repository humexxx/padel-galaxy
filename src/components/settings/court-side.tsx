import type { PreferredSide } from "@/lib/user-profile"

/**
 * Half a padel court from above, as the player sees it: the net in front, at
 * the top, and the glass behind. The side they like is filled in; with no
 * preference both are, in a lighter tone.
 */
export function CourtSide({ side }: { side: PreferredSide }) {
  const clip = `court-${side}`
  return (
    <svg
      viewBox="0 0 76 60"
      aria-hidden
      className="h-13 w-[4.125rem] text-muted-foreground group-data-checked/tile:text-primary sm:h-15 sm:w-19"
    >
      <clipPath id={clip}>
        <path d="M4 4h68v48a6 6 0 0 1-6 6H10a6 6 0 0 1-6-6z" />
      </clipPath>
      <g clipPath={`url(#${clip})`} fill="currentColor">
        <rect x="4" y="4" width="68" height="54" className="opacity-15" />
        {side === "any" ? (
          <rect
            x="4"
            y="4"
            width="68"
            height="54"
            className="opacity-25 group-data-checked/tile:opacity-50"
          />
        ) : (
          <rect
            x={side === "reves" ? 4 : 38}
            y="4"
            width="34"
            height="54"
            className="opacity-50 group-data-checked/tile:opacity-100"
          />
        )}
      </g>
      <path
        d="M38 4v36M4 40h68"
        strokeWidth="2"
        className="stroke-card group-data-checked/tile:stroke-secondary"
      />
      <path
        d="M2 3h72"
        stroke="currentColor"
        strokeWidth="3"
        strokeLinecap="round"
        className="opacity-70 group-data-checked/tile:opacity-100"
      />
    </svg>
  )
}
