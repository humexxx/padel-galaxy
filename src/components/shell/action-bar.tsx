import * as React from "react"
import { createPortal } from "react-dom"

import { useShell } from "@/components/shell/shell-context"
import { useIsMobile } from "@/hooks/use-media-query"
import { cn } from "@/lib/utils"

/**
 * The button that moves a screen forward (save, next round). On a phone it
 * is a row of the app shell, right under the content that scrolls, so it is
 * always in reach of the thumb; from `sm` up it closes the page in the flow.
 *
 * On phones it renders outside the page's own element. A submit button in
 * here needs `form="the-form-id"`.
 */
export function ActionBar({ className, ...props }: React.ComponentProps<"div">) {
  const shell = useShell()
  const isMobile = useIsMobile()

  if (!isMobile || !shell) {
    return (
      <div
        data-slot="action-bar"
        className={cn("flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-end", className)}
        {...props}
      />
    )
  }
  return (
    shell.actions &&
    createPortal(
      <div
        data-slot="action-bar"
        className={cn(
          "flex flex-col gap-2 bg-surface-container px-4 pt-3 pb-[max(0.75rem,var(--safe-bottom))] in-data-[keyboard=open]:hidden",
          className,
        )}
        {...props}
      />,
      shell.actions,
    )
  )
}
