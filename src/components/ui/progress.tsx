import { Progress as ProgressPrimitive } from "@base-ui/react/progress"

import { cn } from "@/lib/utils"

/**
 * Material's linear indicator: the active part and what's left are two
 * separate strokes, with a dot marking the end.
 */
function Progress({ className, value, ...props }: ProgressPrimitive.Root.Props) {
  return (
    <ProgressPrimitive.Root value={value} data-slot="progress" className={cn("w-full", className)} {...props}>
      <ProgressPrimitive.Track className="relative flex h-1 w-full gap-1">
        <ProgressPrimitive.Indicator className="h-full min-w-1 shrink-0 rounded-full bg-current transition-[width] duration-500 ease-out" />
        <span className="h-full min-w-0 flex-1 rounded-full bg-current/20" />
        <span className="absolute top-0 right-0 size-1 rounded-full bg-current" />
      </ProgressPrimitive.Track>
    </ProgressPrimitive.Root>
  )
}

export { Progress }
