import { Link } from "react-router"

import type { NavItem } from "@/hooks/use-nav-items"
import { cn } from "@/lib/utils"

type Props = {
  items: NavItem[]
  /** The destination that is already open was tapped again. */
  onReselect: () => void
}

/**
 * The phone's Material navigation bar: the last row of the app shell, within
 * reach of the thumb and clear of the home indicator.
 */
export function NavigationBar({ items, onReselect }: Props) {
  return (
    <nav
      aria-label="Principal"
      data-slot="navigation-bar"
      className="shrink-0 bg-surface-container pb-[env(safe-area-inset-bottom)] in-data-[keyboard=open]:hidden"
    >
      <ul className="flex h-16 items-stretch px-1">
        {items.map((item) => (
          <li key={item.to} className="min-w-0 flex-1">
            <Link
              to={item.to}
              onClick={(e) => {
                if (!item.active) return
                e.preventDefault()
                onReselect()
              }}
              aria-current={item.active ? "page" : undefined}
              className="group flex h-full flex-col items-center justify-center gap-1 outline-none"
            >
              <NavigationIcon item={item} />
              <span
                className={cn(
                  "max-w-full truncate px-0.5 text-xs leading-4 font-medium",
                  item.active ? "text-primary" : "text-muted-foreground",
                )}
              >
                {item.label}
              </span>
              {item.count !== undefined && (
                <span className="sr-only">, {item.count} sin terminar</span>
              )}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  )
}

/** The icon on its pill: filled on a tonal pill when active. */
export function NavigationIcon({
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
        "relative flex h-8 w-14 max-w-full items-center justify-center rounded-full transition-colors duration-200 group-focus-visible:ring-2 group-focus-visible:ring-ring",
        item.active
          ? "bg-secondary text-secondary-foreground"
          : "text-muted-foreground group-hover:bg-foreground/8 group-active:bg-foreground/12",
        className,
      )}
    >
      <item.icon className="size-6" filled={item.active} />
      {item.count !== undefined && (
        <span
          aria-hidden
          className={cn(
            "absolute -top-0.5 left-1/2 ml-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-destructive px-1 text-[11px] leading-none font-medium text-destructive-foreground tabular-nums",
            badgeClassName,
          )}
        >
          {item.count}
        </span>
      )}
    </span>
  )
}
