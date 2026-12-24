import * as React from "react"
import { Dialog as DialogPrimitive } from "@base-ui/react/dialog"
import { Drawer as SheetPrimitive } from "@base-ui/react/drawer"
import { toast } from "sonner"

import { CloseIcon } from "@/components/icons"
import { Button } from "@/components/ui/button"
import { BackCloses } from "@/components/ui/dialog"
import { TapShield } from "@/components/ui/tap-shield"
import { useStatusBarColor } from "@/hooks/use-status-bar-color"
import { cn } from "@/lib/utils"

/**
 * Material's modal bottom sheet, for phones: it opens next to the thumb and
 * a swipe down puts it away. It sits on top of the on-screen keyboard
 * (`--keyboard`, see lib/keyboard.ts), so its buttons stay in view while
 * typing.
 */
function Sheet({ ...props }: SheetPrimitive.Root.Props) {
  return <SheetPrimitive.Root data-slot="sheet" {...props} />
}

function SheetTrigger({ ...props }: SheetPrimitive.Trigger.Props) {
  return <SheetPrimitive.Trigger data-slot="sheet-trigger" {...props} />
}

function SheetClose({ ...props }: SheetPrimitive.Close.Props) {
  return <SheetPrimitive.Close data-slot="sheet-close" {...props} />
}

/** A snackbar left from before would cover the foot of the sheet. */
function ClearSnackbars() {
  React.useEffect(() => {
    toast.dismiss()
  }, [])
  return null
}

function SheetContent({
  className,
  children,
  showCloseButton = false,
  ...props
}: SheetPrimitive.Popup.Props & {
  /** For sheets with a form, where leaving should be an explicit choice too. */
  showCloseButton?: boolean
}) {
  return (
    <SheetPrimitive.Portal>
      <SheetPrimitive.Backdrop
        data-slot="sheet-overlay"
        // Also over another sheet, which would look just as active.
        forceRender
        // While it leaves, too: a tap would go through to the page.
        style={{ pointerEvents: "auto" }}
        className="fixed inset-0 z-50 bg-black/40 opacity-[calc(1-var(--drawer-swipe-progress,0))] transition-opacity duration-300 ease-out data-ending-style:opacity-0 data-starting-style:opacity-0 data-swiping:duration-0"
      />
      <SheetPrimitive.Viewport className="group/viewport fixed inset-0 z-50 flex items-end justify-center pb-(--keyboard)">
        {/* iOS colours the edge of the screen, and around the keyboard, with
            the background of whatever it finds there while the sheet comes
            in. This way that isn't a button. */}
        <span
          aria-hidden
          data-slot="sheet-edge"
          className="pointer-events-none absolute inset-x-0 bottom-0 z-10 h-2 bg-background group-data-ending-style/viewport:hidden"
        />
        <SheetPrimitive.Popup
          data-slot="sheet-content"
          className={cn(
            "relative flex max-h-[calc(100dvh-var(--keyboard,0px)-2.5rem)] w-full max-w-[40rem] translate-y-(--drawer-swipe-movement-y) flex-col rounded-t-[28px] bg-background pb-[env(safe-area-inset-bottom)] text-sm text-foreground shadow-elevation-3 transition-transform duration-300 ease-[cubic-bezier(0.05,0.7,0.1,1)] outline-none in-data-[keyboard=open]:pb-0 data-ending-style:translate-y-full data-ending-style:duration-200 data-ending-style:ease-in data-starting-style:translate-y-full data-swiping:duration-0 data-swiping:select-none motion-reduce:transition-opacity motion-reduce:data-ending-style:translate-y-0 motion-reduce:data-ending-style:opacity-0 motion-reduce:data-starting-style:translate-y-0 motion-reduce:data-starting-style:opacity-0",
            // Dragged up past its resting place, the sheet shows more of
            // itself instead of the page behind.
            "after:absolute after:inset-x-0 after:top-full after:h-32 after:bg-inherit",
            className,
          )}
          {...props}
        >
          <ClearSnackbars />
          <TapShield />
          <SheetPrimitive.Close
            data-slot="sheet-handle"
            className="group/handle flex h-9 w-full shrink-0 items-center justify-center outline-none"
          >
            <span
              aria-hidden
              className="h-1 w-8 rounded-full bg-muted-foreground/40 group-focus-visible/handle:ring-2 group-focus-visible/handle:ring-ring group-focus-visible/handle:ring-offset-2"
            />
            <span className="sr-only">Cerrar</span>
          </SheetPrimitive.Close>
          {children}
          {showCloseButton && (
            <SheetPrimitive.Close
              data-slot="sheet-close"
              render={
                <Button
                  variant="ghost"
                  size="icon"
                  className="absolute top-6 right-2"
                  aria-label="Cerrar"
                />
              }
            >
              <CloseIcon />
            </SheetPrimitive.Close>
          )}
        </SheetPrimitive.Popup>
      </SheetPrimitive.Viewport>
    </SheetPrimitive.Portal>
  )
}

function PageStatusBar() {
  useStatusBarColor("page")
  return null
}

/**
 * Material's full-screen dialog: a long form as a page of its own over the
 * app. It has no swipe to put it away, which a scroll in a form so long would
 * set off. Goes in a `Dialog`, not in a `Sheet`.
 */
function FullScreenContent({ className, children, ...props }: DialogPrimitive.Popup.Props) {
  return (
    <DialogPrimitive.Portal>
      <DialogPrimitive.Popup
        data-slot="full-screen-content"
        className={cn(
          "fixed inset-x-0 top-0 z-50 flex h-[calc(100dvh-var(--keyboard,0px))] flex-col bg-background pr-[env(safe-area-inset-right)] pb-[env(safe-area-inset-bottom)] pl-[env(safe-area-inset-left)] text-sm text-foreground transition-[translate,opacity] duration-300 ease-[cubic-bezier(0.05,0.7,0.1,1)] outline-none in-data-[keyboard=open]:pb-0 data-ending-style:translate-y-16 data-ending-style:opacity-0 data-ending-style:duration-200 data-ending-style:ease-in data-starting-style:translate-y-16 data-starting-style:opacity-0 motion-reduce:data-ending-style:translate-y-0 motion-reduce:data-starting-style:translate-y-0",
          className,
        )}
        {...props}
      >
        <ClearSnackbars />
        <PageStatusBar />
        <TapShield />
        <BackCloses />
        {children}
      </DialogPrimitive.Popup>
      {/* The colour for iOS at the bottom edge, as in SheetContent: that of
          the footer, and of the app's own bar behind while it leaves. */}
      <span
        aria-hidden
        className="pointer-events-none fixed inset-x-0 bottom-0 z-50 h-2 bg-surface-container"
      />
    </DialogPrimitive.Portal>
  )
}

function SheetHeader({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="sheet-header"
      className={cn("flex shrink-0 flex-col gap-1 px-6 pb-4", className)}
      {...props}
    />
  )
}

/** The part that scrolls when the sheet is taller than the screen. */
function SheetBody({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="sheet-body"
      className={cn("min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 pb-4", className)}
      {...props}
    />
  )
}

function SheetFooter({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="sheet-footer"
      className={cn("flex shrink-0 flex-col gap-2 px-4 pt-3 pb-4", className)}
      {...props}
    />
  )
}

function SheetTitle({ className, ...props }: SheetPrimitive.Title.Props) {
  return (
    <SheetPrimitive.Title
      data-slot="sheet-title"
      className={cn("text-[1.375rem] leading-7 font-normal text-balance", className)}
      {...props}
    />
  )
}

function SheetDescription({ className, ...props }: SheetPrimitive.Description.Props) {
  return (
    <SheetPrimitive.Description
      data-slot="sheet-description"
      className={cn("text-sm text-muted-foreground", className)}
      {...props}
    />
  )
}

export {
  Sheet,
  SheetTrigger,
  SheetClose,
  SheetContent,
  FullScreenContent,
  SheetHeader,
  SheetBody,
  SheetFooter,
  SheetTitle,
  SheetDescription,
}
