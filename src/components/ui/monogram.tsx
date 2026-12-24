import { cn } from "@/lib/utils"

// Google's 700 shades: white on any of them passes AA at this size.
const COLORS = [
  "#1967d2", "#c5221f", "#188038", "#b06000", "#8430ce",
  "#007b83", "#b80672", "#3f51b5", "#795548", "#455a64",
]

/** The same person gets the same colour on every screen. */
export function monogramColor(seed: string): string {
  let hash = 0
  for (const char of seed) hash = (hash * 31 + char.codePointAt(0)!) | 0
  return COLORS[Math.abs(hash) % COLORS.length]
}

/**
 * A person without a photo: the first letter of the name on a colour of
 * their own, as in Google Contacts. Decorative, the name is always next to it.
 */
export function Monogram({
  name,
  className,
}: {
  name: string
  /** Sets the size: `size-10 text-lg` by default. */
  className?: string
}) {
  const initial = [...name.trim()][0]?.toLocaleUpperCase("es") ?? "?"
  return (
    <span
      aria-hidden
      data-slot="monogram"
      style={{ backgroundColor: monogramColor(name.trim().toLocaleLowerCase("es")) }}
      className={cn(
        "flex size-10 shrink-0 items-center justify-center rounded-full text-lg leading-none font-normal text-white select-none",
        className,
      )}
    >
      {initial}
    </span>
  )
}
