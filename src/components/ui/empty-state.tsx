import * as React from "react"

import type { IconComponent } from "@/components/icons"
import { cn } from "@/lib/utils"

/** Material's nine-lobed "cookie", as a path in a 100×100 box. */
const COOKIE = (() => {
  const points = Array.from({ length: 180 }, (_, i) => {
    const angle = (i / 180) * 2 * Math.PI
    const radius = 45 + 4 * Math.cos(9 * angle)
    return `${(50 + radius * Math.cos(angle)).toFixed(1)} ${(50 + radius * Math.sin(angle)).toFixed(1)}`
  })
  return `M${points.join("L")}Z`
})()

/** Backdrop for a single icon: empty states, a trophy, a success. */
export function Cookie({ className, children }: { className?: string; children: React.ReactNode }) {
  return (
    <span
      aria-hidden
      className={cn(
        "relative flex size-24 shrink-0 items-center justify-center text-secondary-foreground [&>svg:last-child]:relative [&>svg:last-child]:size-10",
        className,
      )}
    >
      <svg viewBox="0 0 100 100" className="absolute inset-0 size-full fill-secondary">
        <path d={COOKIE} />
      </svg>
      {children}
    </span>
  )
}

/** Nothing to show yet: says so and offers the way out. */
export function EmptyState({
  icon: Icon,
  title,
  children,
  action,
  className,
}: {
  icon: IconComponent
  title: string
  children?: React.ReactNode
  action?: React.ReactNode
  className?: string
}) {
  return (
    <div
      data-slot="empty-state"
      className={cn("flex flex-col items-center px-6 py-12 text-center", className)}
    >
      <Cookie>
        <Icon />
      </Cookie>
      <h2 className="mt-6 text-[1.375rem] leading-7 text-balance">{title}</h2>
      {children && (
        <p className="mt-2 max-w-sm text-sm text-pretty text-muted-foreground">{children}</p>
      )}
      {action && <div className="mt-6">{action}</div>}
    </div>
  )
}
