import { cn } from "@/lib/utils"

/** The number keys for the scores, with the 6 pressed. */
export function ScorePadPicture() {
  return (
    <div className="grid grid-cols-3 gap-2 rounded-t-[28px] bg-surface-container px-4 pt-3 pb-4 text-foreground">
      <p className="col-span-3 truncate px-2 pt-2 pb-3 text-sm">
        <span className="text-muted-foreground">Games de </span>
        <span className="font-medium">Caro y Juan</span>
      </p>
      {[1, 2, 3, 4, 5, 6, 7, 8, 9].map((games) => (
        <span
          key={games}
          className={cn(
            "flex h-13 items-center justify-center rounded-full text-2xl tabular-nums",
            games === 6 ? "bg-secondary text-secondary-foreground" : "bg-surface-bright",
          )}
        >
          {games}
        </span>
      ))}
    </div>
  )
}
