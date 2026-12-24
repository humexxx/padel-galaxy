import { PairPicture } from "@/components/landing/pictures/match"
import { PARTNERS } from "@/components/landing/sample-pozo"

/** One player's partner, round after round. */
export function PartnersPicture() {
  return (
    <div className="space-y-0.5 overflow-hidden rounded-t-[20px]">
      {PARTNERS.map((name, i) => (
        <div
          key={name}
          className="flex h-16 items-center gap-4 bg-card px-4 text-base text-card-foreground"
        >
          <PairPicture names={["Caro Sosa", name]} className="size-10 text-lg" />
          <span className="flex-1 truncate">Caro y {name.split(" ")[0]}</span>
          <span className="text-sm text-muted-foreground">Ronda {i + 1}</span>
        </div>
      ))}
    </div>
  )
}
