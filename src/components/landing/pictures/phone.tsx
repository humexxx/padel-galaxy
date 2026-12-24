import type * as React from "react"

import { cn } from "@/lib/utils"

/** A phone with its screen, 23.5rem wide. Scale it with `zoom`, which takes the text along. */
export function Phone({ className, children }: { className?: string; children: React.ReactNode }) {
  return (
    <div
      data-slot="phone"
      className={cn(
        "w-[23.5rem] shrink-0 rounded-[3.25rem] bg-inverse-surface p-2.5 text-left text-foreground dark:bg-muted",
        className,
      )}
    >
      <div className="flex h-[48rem] flex-col overflow-hidden rounded-[2.625rem] bg-background">
        <div className="relative flex h-11 shrink-0 items-center justify-between px-7 text-sm font-medium tabular-nums">
          20:42
          <span className="absolute left-1/2 size-4 -translate-x-1/2 rounded-full bg-inverse-surface dark:bg-muted" />
          <span className="flex h-3 w-6 rounded-[4px] border-[1.5px] border-current p-px">
            <span className="w-3/4 rounded-[1.5px] bg-current" />
          </span>
        </div>
        {children}
      </div>
    </div>
  )
}
