import { STANDINGS } from "@/components/landing/sample-pozo"
import { MEDALS } from "@/components/pozo/medals"
import { Monogram } from "@/components/ui/monogram"
import { cn } from "@/lib/utils"

const ROW =
  "grid grid-cols-[2rem_minmax(0,1fr)_2.25rem_3.5rem] items-center px-3 @md:grid-cols-[2.5rem_minmax(0,1fr)_2.5rem_3rem_4rem]"

export function StandingsPicture() {
  return (
    <div className="@container overflow-hidden rounded-[20px] bg-card py-1 text-card-foreground">
      <div className={cn(ROW, "h-12 text-right text-xs font-medium text-muted-foreground")}>
        <span />
        <span className="pl-2 text-left">Jugador</span>
        <span className="hidden @md:block">PJ</span>
        <span>Dif</span>
        <span className="pr-1 font-semibold text-foreground">Games</span>
      </div>
      {STANDINGS.map(({ name, played, difference, games }, i) => (
        <div
          key={name}
          className={cn(ROW, "h-13 border-t text-right text-sm text-muted-foreground tabular-nums")}
        >
          <span
            className={cn(
              "flex size-7 items-center justify-center rounded-full font-medium text-foreground",
              MEDALS[i],
            )}
          >
            {i + 1}
          </span>
          <span className="flex min-w-0 items-center gap-2 pl-2 text-foreground">
            <Monogram name={name} className="size-7 text-sm" />
            <span className="truncate text-[0.9375rem]">{name}</span>
          </span>
          <span className="hidden @md:block">{played}</span>
          <span
            className={cn(difference > 0 && "text-success", difference < 0 && "text-destructive")}
          >
            {difference > 0 ? `+${difference}` : difference}
          </span>
          <span className="pr-1 text-base font-semibold text-foreground">{games}</span>
        </div>
      ))}
    </div>
  )
}
