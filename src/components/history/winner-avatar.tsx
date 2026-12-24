import { CrownIcon, TrophyIcon } from "@/components/icons"
import { Monogram } from "@/components/ui/monogram"

/** The winner's monogram with a crown, or the pair's two in the same space. */
export function WinnerAvatar({ names }: { names: string[] | null }) {
  if (!names) {
    return (
      <span
        aria-hidden
        className="flex size-10 shrink-0 items-center justify-center rounded-full bg-muted text-muted-foreground"
      >
        <TrophyIcon className="size-5" />
      </span>
    )
  }
  return (
    <span aria-hidden className="relative size-10 shrink-0">
      {names.length > 1 ? (
        <>
          <Monogram name={names[0]} className="absolute top-0 left-0 size-6 text-xs" />
          <Monogram
            name={names[1]}
            className="absolute right-0 bottom-0 size-6 text-xs ring-2 ring-card"
          />
        </>
      ) : (
        <Monogram name={names[0]} />
      )}
      <span className="absolute -top-1 -right-1 flex size-[1.125rem] items-center justify-center rounded-full bg-gold text-gold-foreground ring-2 ring-card">
        <CrownIcon filled className="size-3" />
      </span>
    </span>
  )
}
