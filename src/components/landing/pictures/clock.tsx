import { NotificationsIcon } from "@/components/icons"
import { cn } from "@/lib/utils"

/** The clock of the round, on the container it is given. */
export function ClockPicture({ large, className }: { large?: boolean; className?: string }) {
  const whole = (
    <>
      Todo el pozo
      <span className="text-base leading-5 font-medium tabular-nums">59:08</span>
    </>
  )
  return (
    <div className={className}>
      <div className="flex min-h-10 items-center justify-between text-sm font-medium">
        Ronda 3 de 7
        <NotificationsIcon />
      </div>
      <div className="flex items-end justify-between gap-4">
        <p
          className={cn(
            "font-rounded font-medium tabular-nums",
            large
              ? "text-[5.5rem] leading-24 max-[22.4rem]:text-[4.5rem] lg:text-[7rem] lg:leading-32"
              : "text-[3.25rem] leading-none",
          )}
        >
          07:42
        </p>
        {!large && <p className="flex shrink-0 flex-col items-end text-xs">{whole}</p>}
      </div>
      <div className="relative mt-3 flex h-1 gap-1">
        <span className="w-2/5 rounded-full bg-current" />
        <span className="flex-1 rounded-full bg-current/20" />
        <span className="absolute right-0 size-1 rounded-full bg-current" />
      </div>
      {large && <p className="mt-4 flex items-center justify-between text-sm">{whole}</p>}
    </div>
  )
}
