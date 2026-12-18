import { Link } from "react-router"

import { NavIndicator } from "@/components/mobile-tab-bar"
import type { NavItem } from "@/hooks/use-nav-items"
import { cn } from "@/lib/utils"

/**
 * Side navigation from `sm` up: a Material navigation rail (icon on its
 * pill, label underneath) that widens into a drawer of full-width rows
 * once there's room for it at `xl`.
 */
export function NavRail({ items }: { items: NavItem[] }) {
  return (
    <nav
      aria-label="Principal"
      className="sticky top-16 hidden h-[calc(100svh-4rem)] w-20 shrink-0 flex-col gap-3 overflow-y-auto px-1 pt-3 pb-6 sm:flex xl:w-64 xl:gap-0.5 xl:px-3"
    >
      {items.map((item) => (
        <Link
          key={item.to}
          to={item.to}
          aria-current={item.active ? "page" : undefined}
          className={cn(
            "group flex flex-col items-center gap-1 rounded-2xl outline-none xl:h-14 xl:flex-row xl:gap-3 xl:rounded-full xl:px-4 xl:transition-colors xl:focus-visible:ring-2 xl:focus-visible:ring-ring",
            item.active
              ? "xl:bg-secondary xl:text-secondary-foreground"
              : "xl:hover:bg-foreground/8",
          )}
        >
          <NavIndicator
            item={item}
            className="w-14 xl:w-auto xl:bg-transparent xl:group-hover:bg-transparent"
            badgeClassName="xl:hidden"
          />
          <span
            className={cn(
              "max-w-full truncate px-1 text-xs leading-4 tracking-[0.01em] xl:px-0 xl:text-sm",
              item.active
                ? "font-semibold text-foreground xl:text-secondary-foreground"
                : "font-medium text-muted-foreground",
            )}
          >
            {item.label}
          </span>
          {item.count !== undefined && (
            <span className="ml-auto hidden text-xs font-medium tabular-nums xl:inline">
              {item.count}
            </span>
          )}
        </Link>
      ))}
    </nav>
  )
}
