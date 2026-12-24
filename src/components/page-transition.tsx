import type { ReactNode } from "react"

/**
 * Mount-time fade/slide-in for route content. CSS only: this is part of the
 * chunk every signed-in page waits for. AppLayout keys it by pathname so it
 * replays on navigation.
 */
export function PageTransition({ children }: { children: ReactNode }) {
  return (
    <div className="animate-in fade-in-0 slide-in-from-bottom-1 duration-200 ease-out">
      {children}
    </div>
  )
}
