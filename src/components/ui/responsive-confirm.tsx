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
  SheetFooter,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet"
import { useIsMobile } from "@/hooks/use-media-query"
import { cn } from "@/lib/utils"

export type ConfirmAction = {
  label: string
  onSelect: () => void
  /** Red: the choice that deletes, revokes, or otherwise can't be undone. */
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

function emphasis({ destructive }: ConfirmAction, primary: boolean) {
  if (destructive) return primary ? "destructive" : "destructive-tonal"
  return primary ? "default" : "secondary"
}

/**
 * A question before something that matters. To say yes or no, Material's basic
 * dialog, with two text buttons. When there is more than one thing to choose,
 * a bottom sheet on phones, with the choices as full-width buttons, and from
 * `sm` up the dialog with its buttons one above the other.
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
  const cancelRef = React.useRef<HTMLButtonElement>(null)

  if (isMobile && actions.length > 1) {
    return (
      <Sheet open={open} onOpenChange={onOpenChange}>
        <SheetContent>
          <SheetHeader>
            <SheetTitle>{title}</SheetTitle>
            {description && <SheetDescription>{description}</SheetDescription>}
          </SheetHeader>
          <SheetFooter>
            {actions.map((action, i) => (
              <Button
                // Not by its label, which can change while it runs: it would
                // be another button, without the focus.
                key={i}
                variant={emphasis(action, i === 0)}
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
          </SheetFooter>
        </SheetContent>
      </Sheet>
    )
  }

  const cancel = (
    <Button
      ref={cancelRef}
      variant="ghost"
      className="text-primary"
      disabled={busy}
      onClick={() => onOpenChange(false)}
    >
      {cancelLabel}
    </Button>
  )
  const several = actions.length > 1
  const choices = actions.map((action, i) => (
    <Button
      key={i}
      variant={several ? emphasis(action, i === 0) : "ghost"}
      className={cn(!several && (action.destructive ? "text-destructive" : "text-primary"))}
      disabled={busy || action.disabled}
      onClick={action.onSelect}
    >
      {action.label}
    </Button>
  ))
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      {/* Enter, pressed once too often, must not delete anything. */}
      <DialogContent
        showCloseButton={false}
        initialFocus={cancelRef}
        className="max-w-[min(35rem,calc(100%-3rem))]"
      >
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          {description && <DialogDescription>{description}</DialogDescription>}
        </DialogHeader>
        {several ? (
          <DialogFooter className="flex-col items-end">
            {choices}
            {cancel}
          </DialogFooter>
        ) : (
          <DialogFooter className="flex-wrap-reverse">
            {cancel}
            {choices}
          </DialogFooter>
        )}
      </DialogContent>
    </Dialog>
  )
}
