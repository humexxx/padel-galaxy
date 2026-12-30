import * as React from "react"

import { cn } from "@/lib/utils"

/**
 * Single shared page-level container. Every authenticated route uses
 * this so widths, gutters, and vertical rhythm stay consistent across
 * the app. Marketing/landing layouts are intentionally NOT using it.
 *
 * Defaults:
 * - `max-w-5xl` — comfortable for tables, charts, and 2-col forms.
 * - `space-y-8` — the gap between sections. Inside one, 16 or 8.
 * - Responsive gutters. The room at the bottom belongs to the app shell,
 *   which knows what bars are there.
 *
 * Override or extend via `className`; the merge happens through cn().
 */
export function PageContainer({
  className,
  ...props
}: React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={cn(
        "mx-auto w-full max-w-5xl space-y-8 px-4 pt-2 sm:px-6 sm:pt-4",
        className,
      )}
      {...props}
    />
  )
}
