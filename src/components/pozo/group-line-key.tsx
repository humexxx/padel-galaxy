import type { LineStyle } from "@/components/pozo/group-chart-data"

const POINTS: Record<LineStyle["point"], string> = {
  circle: "size-2.5 rounded-full",
  diamond: "size-[9px] rotate-45 rounded-[2px]",
}

/** A piece of each stroke, small enough to go next to a name. */
const PIECES: Record<Exclude<LineStyle["stroke"], "solid">, string[]> = {
  dashed: ["h-1 w-1.5", "h-1 w-1.5"],
  dotted: ["size-[3px]", "size-[3px]", "size-[3px]"],
  mixed: ["h-1 w-[7px]", "size-1"],
}

/** Which line is a player's. Without a style, the empty place of someone
 *  who isn't on the chart. */
export function LineKey({ style }: { style: LineStyle | undefined }) {
  return (
    <span
      aria-hidden
      className="flex h-3 w-3.5 shrink-0 items-center justify-between"
      style={{ color: style?.color }}
    >
      {!style ? (
        <span className="mx-auto size-2.5 rounded-full border-[1.5px] border-current opacity-50" />
      ) : style.stroke === "solid" ? (
        <span className={`mx-auto bg-current ${POINTS[style.point]}`} />
      ) : (
        PIECES[style.stroke].map((piece, i) => (
          <span key={i} className={`rounded-full bg-current ${piece}`} />
        ))
      )}
    </span>
  )
}
