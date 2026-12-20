import { Link } from "react-router"

import type { NavItem } from "@/hooks/use-nav-items"
import { cn } from "@/lib/utils"

/**
 * The phone's primary navigation: a Material navigation bar pinned to the
 * bottom edge, within reach of the thumb and clear of the home indicator.
 * The active destination gets the pill indicator behind its icon. Hidden
 * from `sm` up, where `NavRail` carries the same destinations.
 */
export function MobileTabBar({ items }: { items: NavItem[] }) {
  return (
    <nav
      aria-label="Principal"
      data-slot="bottom-nav"
      className="fixed inset-x-0 bottom-0 z-40 bg-surface-container pb-[env(safe-area-inset-bottom)] sm:hidden"
    >
      <ul className="flex h-16 items-stretch px-1">
        {items.map((item) => (
          <li key={item.to} className="min-w-0 flex-1">
            <Link
              to={item.to}
              aria-current={item.active ? "page" : undefined}
              className="group flex h-full flex-col items-center justify-center gap-1 outline-none"
            >
              <NavIndicator item={item} />
              <span
                className={cn(
                  "max-w-full truncate px-1 text-xs leading-4 tracking-[0.01em]",
                  item.active
                    ? "font-semibold text-foreground"
                    : "font-medium text-muted-foreground",
                )}
              >
                {item.label}
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  )
}

/** The icon on its pill: tonal when active, a faint state layer on hover/press. */
export function NavIndicator({
  item,
  className,
  badgeClassName,
}: {
  item: NavItem
  className?: string
  badgeClassName?: string
}) {
  return (
    <span
      className={cn(
        "relative flex h-8 w-16 items-center justify-center rounded-full transition-colors group-focus-visible:ring-2 group-focus-visible:ring-ring",
        item.active
          ? "bg-secondary text-secondary-foreground"
          : "text-muted-foreground group-hover:bg-foreground/8 group-active:bg-foreground/12",
        className,
      )}
    >
      <item.icon className="size-6" strokeWidth={item.active ? 2.25 : 1.75} />
      {item.count !== undefined && (
        <span
          className={cn(
            "absolute -top-0.5 right-2.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-destructive px-1 text-[11px] leading-none font-medium text-destructive-foreground tabular-nums",
            badgeClassName,
          )}
        >
          {item.count}
        </span>
      )}
    </span>
  )
}
