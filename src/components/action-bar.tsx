import * as React from "react"

import { cn } from "@/lib/utils"

/**
 * The buttons that finish a screen (save, next round). On a phone they
 * stick to the bottom edge, just above the navigation bar, full width and
 * primary action last — reachable with the thumb however long the page
 * is. From `sm` up they sit in the flow, right-aligned.
 */
export function ActionBar({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="action-bar"
      className={cn(
        "sticky bottom-(--bottom-nav) z-20 -mx-4 flex flex-col gap-2 border-t bg-background/95 px-4 py-3 backdrop-blur supports-[backdrop-filter]:bg-background/80 sm:static sm:mx-0 sm:flex-row sm:items-center sm:justify-end sm:border-0 sm:bg-transparent sm:p-0 sm:backdrop-blur-none",
        className,
      )}
      {...props}
    />
  )
}
