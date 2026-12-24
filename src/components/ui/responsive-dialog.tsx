import * as React from "react"

import { CloseIcon } from "@/components/icons"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog"
import {
  FullScreenContent,
  Sheet,
  SheetBody,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet"
import { useIsMobile } from "@/hooks/use-media-query"
import { cn } from "@/lib/utils"

/** A phone on its side keeps very little next to the keyboard: it goes to the
 *  field and the buttons. */
const SIDEWAYS = cn(
  "short:max-h-[calc(100dvh-var(--keyboard,0px)-1rem)] short:gap-2 short:py-3",
  "short:in-data-[keyboard=open]:*:data-[slot=dialog-close]:hidden short:in-data-[keyboard=open]:**:data-[slot=dialog-header]:sr-only short:**:data-[slot=dialog-footer]:pt-0",
)

type Props = {
  open: boolean
  onOpenChange: (open: boolean) => void
  title: string
  description?: React.ReactNode
  /** Optional pre-built trigger. Omit when the caller opens it imperatively. */
  trigger?: React.ReactElement<Record<string, unknown>>
  children: React.ReactNode
  /** Action buttons, primary last. Stacked full-width on phones. */
  footer?: React.ReactNode
  /** Keep the sheet at full height. For forms whose rows come and go: a
   *  sheet sized to its content grows upwards, and everything under the
   *  thumb moves. */
  tall?: boolean
  /** On phones, a page of its own over the app instead of a sheet. For long
   *  forms. */
  fullScreen?: boolean
  /** Icon buttons at the end of the title's row, before the close button. */
  headerActions?: React.ReactNode
  /** The × from `sm` up. By default a footer replaces it: that one brings its
   *  own "Cancelar". For dialogs that only show or pick something. */
  closeButton?: boolean
  className?: string
}

/**
 * A form that fits the platform: a bottom sheet on phones, a dialog from
 * `sm` up. In both the title and the buttons stay put and only the fields
 * scroll.
 */
export function ResponsiveDialog({
  open,
  onOpenChange,
  title,
  description,
  trigger,
  children,
  footer,
  tall,
  fullScreen,
  headerActions,
  closeButton = !footer,
  className,
}: Props) {
  const isMobile = useIsMobile()
  const pageRef = React.useRef<HTMLDivElement>(null)

  // Who gets the focus back. It's noted here, before the content mounts: a
  // field with `autoFocus` (which is what brings up the keyboard on an iPhone)
  // takes it before the dialog itself looks.
  const [opener, setOpener] = React.useState<Element | null>(null)
  const [wasOpen, setWasOpen] = React.useState(false)
  if (open !== wasOpen) {
    setWasOpen(open)
    if (open) setOpener(document.activeElement)
  }
  function finalFocus() {
    // A dialog opened in the place of this one ("Editar", from a class) has
    // the focus by the time this one is gone.
    if (document.activeElement?.closest("[role=dialog][data-open], [role=alertdialog][data-open]")) {
      return false
    }
    const usable = opener instanceof HTMLElement && opener !== document.body && opener.isConnected
    return usable ? opener : true
  }

  if (isMobile && fullScreen) {
    return (
      <Dialog open={open} onOpenChange={onOpenChange}>
        {trigger && <DialogTrigger render={trigger} />}
        <FullScreenContent
          ref={pageRef}
          // Otherwise it would be the ×, ringed as if someone had gone there.
          initialFocus={pageRef}
          finalFocus={finalFocus}
          className={className}
        >
          <div className="flex h-16 shrink-0 items-center gap-2 px-1">
            <DialogClose render={<Button variant="ghost" size="icon" aria-label="Cerrar" />}>
              <CloseIcon />
            </DialogClose>
            <DialogTitle className="min-w-0 flex-1 truncate text-[1.375rem] leading-7">
              {title}
            </DialogTitle>
            {headerActions}
          </div>
          <SheetBody className="pt-1">
            {description && <DialogDescription className="pb-4">{description}</DialogDescription>}
            {children}
          </SheetBody>
          {footer && (
            <SheetFooter className="flex-col-reverse bg-surface-container pb-3">
              {footer}
            </SheetFooter>
          )}
        </FullScreenContent>
      </Dialog>
    )
  }

  if (isMobile) {
    return (
      <Sheet open={open} onOpenChange={onOpenChange}>
        {trigger && <SheetTrigger render={trigger} />}
        <SheetContent
          showCloseButton
          finalFocus={finalFocus}
          className={cn(tall && "h-[calc(100dvh-var(--keyboard,0px)-2.5rem)]", className)}
        >
          <TitleRow actions={headerActions} closeButton>
            <SheetHeader className={headerActions ? "min-w-0 flex-1 pr-2" : "pr-14"}>
              <SheetTitle>{title}</SheetTitle>
              {description && <SheetDescription>{description}</SheetDescription>}
            </SheetHeader>
          </TitleRow>
          <SheetBody>{children}</SheetBody>
          {footer && <SheetFooter className="flex-col-reverse">{footer}</SheetFooter>}
        </SheetContent>
      </Sheet>
    )
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      {trigger && <DialogTrigger render={trigger} />}
      <DialogContent
        finalFocus={finalFocus}
        showCloseButton={closeButton}
        className={cn(
          "flex max-h-[min(88dvh,48rem,calc(100dvh-var(--keyboard,0px)-2rem))] flex-col sm:max-w-lg",
          SIDEWAYS,
          className,
        )}
      >
        <TitleRow actions={headerActions} closeButton={closeButton}>
          <DialogHeader
            className={headerActions ? "min-w-0 flex-1" : cn("shrink-0", closeButton && "pr-8")}
          >
            <DialogTitle>{title}</DialogTitle>
            {description && <DialogDescription>{description}</DialogDescription>}
          </DialogHeader>
        </TitleRow>
        {/* Negative inset + matching padding so focus rings on the edge
            fields aren't clipped by the scroll container. */}
        <div className="-mx-6 min-h-0 flex-1 overflow-y-auto overscroll-contain px-6 py-1">
          {children}
        </div>
        {footer && <DialogFooter className="shrink-0">{footer}</DialogFooter>}
      </DialogContent>
    </Dialog>
  )
}

/** Lines the header's own buttons up with the ×, which is placed apart. */
function TitleRow({
  actions,
  closeButton,
  children,
}: {
  actions?: React.ReactNode
  closeButton: boolean
  children: React.ReactNode
}) {
  if (!actions) return children
  return (
    <div className="flex shrink-0 items-start">
      {children}
      <div className={cn("-mt-3 flex shrink-0 sm:-mr-3", closeButton && "mr-14 sm:mr-6")}>
        {actions}
      </div>
    </div>
  )
}
