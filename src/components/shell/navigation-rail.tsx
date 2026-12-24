import { Link, useLocation } from "react-router"

import { AddIcon, CalendarAddOnIcon, TrophyIcon } from "@/components/icons"
import { NavigationIcon } from "@/components/shell/navigation-bar"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import type { NavItem } from "@/hooks/use-nav-items"
import { cn } from "@/lib/utils"

type Props = {
  items: NavItem[]
  onReselect: () => void
  /** The drawer of full-width rows, instead of the rail of icons with their
   *  label underneath. */
  expanded: boolean
  className?: string
}

/**
 * Side navigation from `sm` up: Material's navigation rail, which the menu
 * button of the app bar expands.
 */
export function NavigationRail({ items, onReselect, expanded, className }: Props) {
  return (
    <nav
      aria-label="Principal"
      data-expanded={expanded || undefined}
      className={cn(
        "flex shrink-0 flex-col overflow-x-hidden overflow-y-auto pt-1 pb-6 transition-[width] duration-200 ease-[cubic-bezier(0.2,0,0,1)] motion-reduce:transition-none",
        expanded ? "w-64 gap-0.5 px-3" : "w-20 gap-3 px-1 short:gap-0.5 short:pb-2",
        className,
      )}
    >
      {items.some((item) => item.to === "/clases") && (
        <CreateButton section={items.find((item) => item.active)?.to} expanded={expanded} />
      )}
      {items.map((item) => (
        <Link
          key={item.to}
          to={item.to}
          onClick={(e) => {
            // On a detail page the destination is active too, but tapping it
            // should leave the detail.
            if (!item.current) return
            e.preventDefault()
            onReselect()
          }}
          aria-current={item.active ? "page" : undefined}
          className={cn(
            // Fixed widths: the icons stay where they are while the rail
            // around them widens.
            "group flex shrink-0 items-center font-medium outline-none",
            expanded
              ? "h-12 w-58 gap-3 rounded-full px-4 text-sm transition-colors focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset"
              : "w-18 flex-col gap-1 rounded-2xl text-xs leading-4 short:gap-0",
            expanded &&
              (item.active ? "bg-secondary text-secondary-foreground" : "hover:bg-foreground/8"),
          )}
        >
          <NavigationIcon
            item={item}
            className={
              expanded ? "w-auto bg-transparent group-hover:bg-transparent" : "short:h-7"
            }
            badgeClassName={cn(expanded && "hidden")}
          />
          <span
            className={cn(
              "max-w-full truncate",
              !expanded && "px-1",
              !item.active
                ? "text-muted-foreground"
                : expanded
                  ? "text-secondary-foreground"
                  : "text-primary",
            )}
          >
            {item.label}
          </span>
          {item.count !== undefined && (
            <span className="sr-only">, {item.count} sin terminar</span>
          )}
          {expanded && item.count !== undefined && (
            <span aria-hidden className="ml-auto text-xs tabular-nums">
              {item.count}
            </span>
          )}
        </Link>
      ))}
    </nav>
  )
}

/** The sections that are about one thing, and how it's created. */
const CREATE: Record<string, { label: string; to: string }> = {
  "/pozos": { label: "Nuevo pozo", to: "/pozos/nuevo" },
  "/clases": { label: "Agendar clase", to: "/clases?nueva=1" },
}

function createClass(expanded: boolean) {
  return cn(
    "state-layer flex h-14 shrink-0 items-center rounded-2xl bg-surface-bright text-sm font-medium whitespace-nowrap text-foreground shadow-elevation-1 transition-shadow outline-none hover:shadow-elevation-2 focus-visible:ring-2 focus-visible:ring-ring",
    expanded
      ? "mb-4 gap-3 self-start pr-6 pl-4"
      : "mx-auto mb-3 w-14 justify-center short:mb-1 short:size-12",
  )
}

/**
 * The button on top of the rail, as in Gmail: it creates what the section
 * is about, and where that's nothing in particular it asks. A page's own
 * floating button is the same thing on phones, so its header doesn't need
 * another one.
 */
function CreateButton({ section = "", expanded }: { section?: string; expanded: boolean }) {
  const { pathname } = useLocation()
  const own = CREATE[section]
  if (own && own.to !== pathname) {
    return (
      <Link
        to={own.to}
        // On its own page it only opens the form, so there's nothing to go
        // back to.
        replace={own.to.split("?")[0] === pathname}
        aria-label={own.label}
        data-tooltip={expanded ? undefined : ""}
        className={createClass(expanded)}
      >
        <AddIcon />
        {expanded && own.label}
      </Link>
    )
  }
  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        aria-label="Nuevo"
        data-tooltip={expanded ? undefined : ""}
        className={createClass(expanded)}
      >
        <AddIcon />
        {expanded && "Nuevo"}
      </DropdownMenuTrigger>
      <DropdownMenuContent className="w-56">
        <DropdownMenuItem render={<Link to="/pozos/nuevo" />}>
          <TrophyIcon />
          Pozo
        </DropdownMenuItem>
        <DropdownMenuItem render={<Link to="/clases?nueva=1" />}>
          <CalendarAddOnIcon />
          Clase
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
