import * as React from "react"
import { Link, useLocation } from "react-router"

import { BrandLogo } from "@/components/brand-logo"
import { MenuIcon, SettingsIcon } from "@/components/icons"
import { AccountMenu } from "@/components/shell/account-menu"
import { NavigationBar } from "@/components/shell/navigation-bar"
import { NavigationDrawer } from "@/components/shell/navigation-drawer"
import { NavigationRail } from "@/components/shell/navigation-rail"
import { ShellContext, type Shell } from "@/components/shell/shell-context"
import { usePageFocus } from "@/components/shell/use-page-focus"
import { useScrollMemory } from "@/components/shell/use-scroll-memory"
import { useScrollState } from "@/components/shell/use-scroll-state"
import { ShootingStars } from "@/components/stars-background"
import { Button } from "@/components/ui/button"
import { TooltipLayer } from "@/components/ui/tooltip"
import { useKeptFocus } from "@/hooks/use-kept-focus"
import { useIsMobile, useMediaQuery } from "@/hooks/use-media-query"
import { useNavExpanded } from "@/hooks/use-nav-expanded"
import { useNavItems } from "@/hooks/use-nav-items"
import { useStatusBarColor, useStatusBarFollows } from "@/hooks/use-status-bar-color"
import { watchKeyboard } from "@/lib/keyboard"
import { scrollBehavior } from "@/lib/motion"
import { cn } from "@/lib/utils"

// The document doesn't scroll, so `sticky` moves nothing. It tells iOS that
// a solid bar sits at the top edge: without it, installed web apps get a blur
// there that smudges the title. iOS continues its colour under the status bar:
// useStatusBarFollows tells it when that changes, which has to be at once and
// not in a transition.
const HEADER = "sticky top-0 z-10 flex h-16 shrink-0 items-center bg-background"

/**
 * The frame around every signed-in page. The document never scrolls: the
 * frame is exactly as tall as the screen and only the content in the middle
 * moves. The app bar, a page's actions and the navigation bar are plain
 * rows of that column, above and below the content.
 *
 * Keep them that way. They used to be `fixed` and `sticky` against a
 * scrolling document, and on iOS that is relative to a viewport the
 * keyboard resizes, pans, and sometimes fails to restore: the bars ended up
 * in the middle of the screen, on top of the scores. A row at the end of a
 * column has nowhere else to go.
 */
export function AppShell({ children }: { children: React.ReactNode }) {
  const { key, pathname, state } = useLocation()
  const items = useNavItems()
  const isMobile = useIsMobile()
  // As in any Google app, the navigation bar belongs to the top-level
  // destinations. A detail page gives that room to its content and has the
  // back arrow instead. One's own page is both: a destination, and a detail
  // when it's opened from a table.
  const cameFrom = (state as { from?: unknown } | null)?.from
  const topLevel = !cameFrom && items.some((item) => item.to === pathname)

  const roomForDrawer = useMediaQuery("(min-width: 80rem)")
  const [navExpanded, toggleNavExpanded] = useNavExpanded()
  const [drawerOpen, setDrawerOpen] = React.useState(false)
  const expanded = roomForDrawer && navExpanded
  // It lies over the page: it closes when that one changes, or when the
  // window gets room for the other or becomes a phone's, which has none.
  const drawerFor = `${key} ${roomForDrawer} ${isMobile}`
  const [drawerWasFor, setDrawerWasFor] = React.useState(drawerFor)
  if (drawerFor !== drawerWasFor) {
    setDrawerWasFor(drawerFor)
    setDrawerOpen(false)
  }

  const [header, setHeader] = React.useState<HTMLElement | null>(null)
  const [actions, setActions] = React.useState<HTMLElement | null>(null)
  const [fab, setFab] = React.useState<HTMLElement | null>(null)
  const shell = React.useMemo<Shell>(
    () => ({ topLevel, header, actions, fab }),
    [topLevel, header, actions, fab],
  )

  const shellRef = React.useRef<HTMLDivElement>(null)
  const scrollerRef = React.useRef<HTMLElement>(null)
  useScrollMemory(scrollerRef)
  usePageFocus(scrollerRef)
  const scrolled = useScrollState(shellRef, scrollerRef)
  useKeptFocus()
  useStatusBarColor(isMobile && scrolled ? "bar" : null)
  useStatusBarFollows(isMobile ? header : null, scrolled)
  useSnackbarClearance(shellRef, scrollerRef, fab)

  React.useEffect(() => {
    document.documentElement.dataset.shell = ""
    const stop = watchKeyboard()
    return () => {
      stop()
      delete document.documentElement.dataset.shell
    }
  }, [])

  function scrollToTop() {
    scrollerRef.current?.scrollTo({ top: 0, behavior: scrollBehavior() })
  }

  return (
    <ShellContext.Provider value={shell}>
      <div
        ref={shellRef}
        data-slot="app-shell"
        data-top-level={topLevel || undefined}
        className="group/shell relative isolate flex h-[calc(100dvh-var(--keyboard,0px))] flex-col overflow-hidden bg-background pr-[env(safe-area-inset-right)] pl-[env(safe-area-inset-left)]"
      >
        <ShootingStars />
        <a
          href="#contenido"
          onClick={(e) => {
            e.preventDefault()
            scrollerRef.current?.focus()
          }}
          className="sr-only z-50 rounded-full bg-primary text-sm font-medium text-primary-foreground focus:not-sr-only focus:absolute focus:top-2 focus:left-2 focus:px-6 focus:py-3"
        >
          Saltar al contenido
        </a>

        {isMobile ? (
          <header
            ref={setHeader}
            className={cn(HEADER, "group-data-[scrolled]/shell:bg-surface-container")}
          />
        ) : (
          <header className={cn(HEADER, "pr-3 pl-4")}>
            <Button
              variant="ghost"
              size="icon"
              className="aria-expanded:not-hover:bg-transparent sm:size-12"
              aria-label="Menú principal"
              aria-expanded={roomForDrawer ? expanded : drawerOpen}
              onClick={roomForDrawer ? toggleNavExpanded : () => setDrawerOpen(true)}
            >
              <MenuIcon />
            </Button>
            <Link
              to="/pozos"
              aria-label="Ir a Pozos"
              className="ml-1 flex min-h-12 shrink-0 items-center rounded-lg outline-none focus-visible:ring-2 focus-visible:ring-ring lg:w-44"
            >
              <BrandLogo />
            </Link>
            <div ref={setHeader} className="mx-4 min-w-0 flex-1" />
            <Button
              asChild
              variant="ghost"
              size="icon"
              className="text-muted-foreground sm:size-12"
            >
              <Link
                to="/settings"
                aria-label="Configuración"
                aria-current={pathname === "/settings" ? "page" : undefined}
              >
                <SettingsIcon filled={pathname === "/settings"} />
              </Link>
            </Button>
            <AccountMenu />
          </header>
        )}

        <div className="flex min-h-0 flex-1">
          {!isMobile && (
            <NavigationRail items={items} onReselect={scrollToTop} expanded={expanded} />
          )}
          <div className="group/content relative flex min-w-0 flex-1 flex-col has-[[data-slot=fab]]:[--fab-space:5rem]">
            <main
              id="contenido"
              ref={scrollerRef}
              aria-labelledby="page-title"
              tabIndex={-1}
              className="min-h-0 flex-1 overflow-x-hidden overflow-y-auto overscroll-contain outline-none"
            >
              <div className="pb-[calc(1.5rem+var(--fab-space,0px)+var(--safe-bottom))]">
                {children}
              </div>
            </main>
            <div className="relative">
              <div
                ref={setFab}
                className="absolute right-4 bottom-[calc(1rem+var(--safe-bottom))] z-20 empty:hidden sm:hidden"
              />
              <div ref={setActions} data-slot="bottom-bar" className="flex flex-col empty:hidden" />
            </div>
          </div>
        </div>

        {isMobile && topLevel && <NavigationBar items={items} onReselect={scrollToTop} />}
      </div>
      {!isMobile && !roomForDrawer && (
        <NavigationDrawer
          open={drawerOpen}
          onOpenChange={setDrawerOpen}
          items={items}
          content={scrollerRef}
          onReselect={() => {
            setDrawerOpen(false)
            scrollToTop()
          }}
        />
      )}
      <TooltipLayer />
    </ShellContext.Provider>
  )
}

/**
 * Tells the snackbar how much of the bottom of the screen the page's own
 * bars take, or its floating button, so a message never lands on top of
 * what to press next.
 */
function useSnackbarClearance(
  shell: React.RefObject<HTMLElement | null>,
  scroller: React.RefObject<HTMLElement | null>,
  fab: HTMLElement | null,
) {
  React.useEffect(() => {
    const frame = shell.current
    const content = scroller.current
    if (!frame || !content || !fab) return
    const root = document.documentElement
    const observer = new ResizeObserver(() => {
      const button = fab.getBoundingClientRect()
      const top = button.height > 0 ? button.top : content.getBoundingClientRect().bottom
      // Measured from the frame and not from the screen: the frame already
      // ends where the keyboard starts.
      const taken = Math.round(frame.getBoundingClientRect().bottom - top)
      root.style.setProperty("--bottom-bars", `${Math.max(0, taken)}px`)
    })
    observer.observe(content)
    observer.observe(fab)
    return () => {
      observer.disconnect()
      root.style.removeProperty("--bottom-bars")
    }
  }, [shell, scroller, fab])
}
