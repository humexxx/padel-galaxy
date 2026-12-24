import type * as React from "react"

export function SectionTitle({ children }: { children: React.ReactNode }) {
  return (
    <h2 className="text-[2rem] leading-10 text-balance sm:text-[2.8125rem] sm:leading-13">
      {children}
    </h2>
  )
}
