import * as React from "react"
import { Slot } from "@radix-ui/react-slot"

import { cn } from "@/lib/utils"

/**
 * Extended floating action button: a page's one primary action, parked in
 * the bottom-right corner above the navigation bar, where a thumb lands.
 * Phones only; wider layouts keep the action inline, next to the content.
 * A page that renders one should end with `<FabSpacer />` so the last row
 * can scroll clear of it.
 */
export function Fab({
  className,
  asChild = false,
  ...props
}: React.ComponentProps<"button"> & { asChild?: boolean }) {
  const Comp = asChild ? Slot : "button"
  return (
    <Comp
      data-slot="fab"
      className={cn(
        "fixed right-4 bottom-[calc(var(--bottom-nav)+1rem)] z-30 inline-flex h-14 items-center gap-3 rounded-2xl bg-secondary pr-5 pl-4 text-sm font-medium tracking-[0.01em] text-secondary-foreground shadow-elevation-3 transition-shadow outline-none select-none focus-visible:ring-2 focus-visible:ring-ring active:shadow-elevation-1 sm:hidden [&_svg]:size-6 [&_svg]:shrink-0",
        className,
      )}
      {...props}
    />
  )
}

export function FabSpacer() {
  return <div aria-hidden className="h-16 sm:hidden" />
}
