import * as React from "react"

import { cn } from "@/lib/utils"

/** A row of figures that read as one block, like the header of Google Fit. */
export function StatGroup({ className, ...props }: React.ComponentProps<"dl">) {
  return (
    <dl
      data-slot="stat-group"
      className={cn(
        "grid auto-cols-fr grid-flow-col gap-0.5 *:rounded-[4px] *:first:rounded-l-[20px] *:last:rounded-r-[20px]",
        className,
      )}
      {...props}
    />
  )
}

export function Stat({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div data-slot="stat" className="flex min-w-0 flex-col-reverse justify-end gap-0.5 bg-card px-2 py-4 text-center">
      <dt className="truncate text-xs text-muted-foreground">{label}</dt>
      <dd className="truncate text-2xl leading-8">{value}</dd>
    </div>
  )
}
