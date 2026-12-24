import * as React from "react"
import { Dialog } from "@base-ui/react/dialog"
import { useLocation } from "react-router"

import { BrandLogo } from "@/components/brand-logo"
import { MenuIcon } from "@/components/icons"
import { NavigationRail } from "@/components/shell/navigation-rail"
import { Button } from "@/components/ui/button"
import { BackCloses } from "@/components/ui/dialog"
import { TapShield } from "@/components/ui/tap-shield"
import type { NavItem } from "@/hooks/use-nav-items"

type Props = {
  open: boolean
  onOpenChange: (open: boolean) => void
  items: NavItem[]
  onReselect: () => void
  /** Takes the focus when a destination is chosen. */
  content: React.RefObject<HTMLElement | null>
}

/** Material's modal navigation drawer: the side navigation in full, over the
 *  page, where there's no room to keep it open. */
export function NavigationDrawer({ open, onOpenChange, items, onReselect, content }: Props) {
  const { key } = useLocation()
  const openedAt = React.useRef(key)
  React.useEffect(() => {
    if (open) openedAt.current = key
  }, [open, key])

  function finalFocus() {
    // "Agendar clase" leaves a form open in its place.
    if (document.activeElement?.closest("[role=dialog][data-open]:not([data-slot=navigation-drawer])")) {
      return false
    }
    if (key === openedAt.current) return true
    // Not returned: the dialog would go to the first control inside it.
    content.current?.focus({ preventScroll: true })
    return false
  }

  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Backdrop className="fixed inset-0 z-50 bg-black/40 transition-opacity duration-200 data-ending-style:opacity-0 data-starting-style:opacity-0" />
        <Dialog.Popup
          data-slot="navigation-drawer"
          aria-label="Menú principal"
          finalFocus={finalFocus}
          className="fixed inset-y-0 left-0 z-50 flex flex-col rounded-r-2xl bg-background pb-[env(safe-area-inset-bottom)] pl-[env(safe-area-inset-left)] shadow-elevation-1 transition-transform duration-300 ease-[cubic-bezier(0.05,0.7,0.1,1)] outline-none data-ending-style:-translate-x-full data-ending-style:duration-200 data-starting-style:-translate-x-full motion-reduce:transition-opacity motion-reduce:data-ending-style:translate-x-0 motion-reduce:data-ending-style:opacity-0 motion-reduce:data-starting-style:translate-x-0 motion-reduce:data-starting-style:opacity-0"
        >
          <TapShield />
          <BackCloses />
          <div className="flex h-16 shrink-0 items-center gap-1 pl-4">
            <Dialog.Close
              render={
                <Button
                  variant="ghost"
                  size="icon"
                  className="sm:size-12"
                  aria-label="Cerrar el menú"
                />
              }
            >
              <MenuIcon />
            </Dialog.Close>
            <BrandLogo />
          </div>
          <NavigationRail items={items} onReselect={onReselect} expanded className="min-h-0 flex-1" />
        </Dialog.Popup>
      </Dialog.Portal>
    </Dialog.Root>
  )
}
