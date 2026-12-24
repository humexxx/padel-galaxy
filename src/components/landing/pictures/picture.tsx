import type * as React from "react"

import { cn } from "@/lib/utils"

/**
 * A drawing of the app. It is only for the eyes: the text next to it already
 * says what it shows, and nothing in it can be used.
 */
export function Picture({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      aria-hidden
      data-slot="picture"
      className={cn("pointer-events-none select-none", className)}
      {...props}
    />
  )
}
