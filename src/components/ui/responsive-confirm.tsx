import * as React from "react"

import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet"
import { useIsMobile } from "@/hooks/use-media-query"

export type ConfirmAction = {
  label: string
  onSelect: () => void
  /** Red — the choice that deletes, revokes, or otherwise can't be undone. */
  destructive?: boolean
  disabled?: boolean
}

type Props = {
  open: boolean
  onOpenChange: (open: boolean) => void
  title: string
  description?: React.ReactNode
  /** In reading order. The first one is the primary choice. */
  actions: ConfirmAction[]
  cancelLabel?: string
  /** Disables every button while the chosen action runs. */
  busy?: boolean
}

/**
 * A confirmation that fits the platform. On a phone it is a Material bottom
 * sheet: the question on top and the choices as full-width buttons at the
 * bottom edge, where the thumb already is, with "Cancelar" last. From `sm`
 * up it is the centered dialog with the same choices.
 */
export function ResponsiveConfirm({
  open,
  onOpenChange,
  title,
  description,
  actions,
  cancelLabel = "Cancelar",
  busy,
}: Props) {
  const isMobile = useIsMobile()

  if (isMobile) {
    return (
      <Sheet open={open} onOpenChange={onOpenChange}>
        <SheetContent
          side="bottom"
          showCloseButton={false}
          className="gap-5 px-6 pt-0 pb-[calc(1.5rem+env(safe-area-inset-bottom))]"
        >
          <div aria-hidden className="mx-auto mt-4 h-1 w-8 rounded-full bg-muted-foreground/40" />
          <SheetHeader className="gap-2 p-0 text-left">
            <SheetTitle className="text-[1.375rem] leading-7 font-normal">{title}</SheetTitle>
            {description && (
              <SheetDescription className="text-sm">{description}</SheetDescription>
            )}
          </SheetHeader>
          <div className="flex flex-col gap-2">
            {actions.map((action, i) => (
              <Button
                key={action.label}
                variant={
                  action.destructive ? "destructive" : i === 0 ? "default" : "secondary"
                }
                className="w-full"
                disabled={busy || action.disabled}
                onClick={action.onSelect}
              >
                {action.label}
              </Button>
            ))}
            <Button
              variant="ghost"
              className="w-full text-primary"
              disabled={busy}
              onClick={() => onOpenChange(false)}
            >
              {cancelLabel}
            </Button>
          </div>
        </SheetContent>
      </Sheet>
    )
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          {description && <DialogDescription>{description}</DialogDescription>}
        </DialogHeader>
        {/* Plain `flex-col`: the footer's default `flex-col-reverse` would
            flip the choices into the opposite of their reading order. */}
        <DialogFooter className="flex-col sm:flex-col sm:items-stretch">
          {actions.map((action, i) => (
            <Button
              key={action.label}
              variant={
                action.destructive ? "destructive" : i === 0 ? "default" : "outline"
              }
              disabled={busy || action.disabled}
              onClick={action.onSelect}
            >
              {action.label}
            </Button>
          ))}
          <Button
            variant="ghost"
            disabled={busy}
            onClick={() => onOpenChange(false)}
          >
            {cancelLabel}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
