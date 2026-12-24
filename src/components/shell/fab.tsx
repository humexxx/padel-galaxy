import { createPortal } from "react-dom"
import { Link } from "react-router"

import type { IconComponent } from "@/components/icons"
import { useShell } from "@/components/shell/shell-context"

type Props = {
  icon: IconComponent
  label: string
} & ({ to: string; onClick?: never } | { to?: never; onClick: () => void })

/**
 * Extended floating action button: a page's one primary action, over the
 * bottom-right corner of the content, where a thumb lands. Scrolling down
 * shrinks it to its icon. Phones only: wider layouts have the button of the
 * navigation rail, or one in the page's header.
 */
export function Fab({ icon: Icon, label, to, onClick }: Props) {
  const shell = useShell()
  const className =
    "state-layer flex h-14 max-w-[calc(100vw-2rem)] min-w-14 items-center justify-center rounded-2xl bg-primary px-4 text-sm font-medium text-primary-foreground shadow-elevation-3 transition-shadow outline-none select-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background active:shadow-elevation-1 in-data-[keyboard=open]:hidden sm:hidden"
  const content = (
    <>
      <Icon />
      <span
        aria-hidden
        className="grid grid-cols-[1fr] transition-[grid-template-columns,opacity] duration-200 ease-out motion-reduce:transition-opacity group-data-[scrolling=down]/shell:grid-cols-[0fr] group-data-[scrolling=down]/shell:opacity-0"
      >
        <span className="truncate">
          <span className="pr-1 pl-3">{label}</span>
        </span>
      </span>
    </>
  )
  const button = to ? (
    <Link to={to} data-slot="fab" aria-label={label} className={className}>
      {content}
    </Link>
  ) : (
    <button type="button" data-slot="fab" aria-label={label} className={className} onClick={onClick}>
      {content}
    </button>
  )
  if (!shell) return button
  return shell.fab && createPortal(button, shell.fab)
}
