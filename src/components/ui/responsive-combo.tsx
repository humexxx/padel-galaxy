import * as React from "react"

import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet"
import { useIsMobile } from "@/hooks/use-media-query"
import { cn } from "@/lib/utils"

type Props = {
  open: boolean
  onOpenChange: (open: boolean) => void
  /** Heading for the bottom sheet (invisible on desktop). */
  title: string
  /**
   * Fully-formed trigger element (typically a `<button>` with its content).
   * Passed to base-ui's `render` prop so Popover/Sheet merge their
   * open/close handlers and aria attributes onto it.
   */
  trigger: React.ReactElement<Record<string, unknown>>
  /** The `<Command>` content, shared between both presentations. */
  children: React.ReactNode
  /** Extra classes for the desktop popover (e.g. a fixed width when the
   * trigger is too narrow to anchor to). Defaults to anchor width. */
  popoverClassName?: string
}

/**
 * Container for a searchable list: an anchored popover from `sm` up, a tall
 * bottom sheet on phones, with room for the list next to the keyboard.
 */
export function ResponsiveCombo({
  open,
  onOpenChange,
  title,
  trigger,
  children,
  popoverClassName,
}: Props) {
  const isMobile = useIsMobile()

  if (isMobile) {
    return (
      <Sheet open={open} onOpenChange={onOpenChange}>
        <SheetTrigger render={trigger} />
        {/* Fixed height, so the list doesn't jump as the search narrows it. */}
        <SheetContent showCloseButton className="h-[calc(100dvh-var(--keyboard,0px)-2.5rem)]">
          <SheetHeader className="pr-14 pb-1">
            <SheetTitle>{title}</SheetTitle>
          </SheetHeader>
          <div className="flex min-h-0 flex-1 flex-col px-2 **:data-[slot=command-list]:max-h-none **:data-[slot=command-list]:flex-1 **:data-[slot=command]:bg-transparent">
            {children}
          </div>
        </SheetContent>
      </Sheet>
    )
  }

  return (
    <Popover open={open} onOpenChange={onOpenChange}>
      <PopoverTrigger render={trigger} />
      <PopoverContent
        className={cn("w-(--anchor-width) p-0", popoverClassName)}
        align="start"
        sideOffset={4}
        // On a phone on its side the keyboard leaves no room under the trigger.
        collisionAvoidance={{ side: "shift", align: "shift", fallbackAxisSide: "none" }}
      >
        {children}
      </PopoverContent>
    </Popover>
  )
}
