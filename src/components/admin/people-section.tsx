import * as React from "react"

import { List, ListSection, ListSkeleton } from "@/components/ui/list"

type Props = {
  title: string
  count: number
  loading?: boolean
  /** What to say when there is nobody. Without it, the section isn't there. */
  empty?: string
  action?: React.ReactNode
  children: React.ReactNode
}

/** A titled list of people that says how many they are. */
export function PeopleSection({ title, count, loading, empty, action, children }: Props) {
  if (!loading && count === 0 && !empty) return null
  return (
    <ListSection
      title={
        <>
          {title} {!loading && count > 0 && <span className="tabular-nums">({count})</span>}
        </>
      }
      action={action}
    >
      {loading ? (
        <ListSkeleton rows={4} />
      ) : count === 0 ? (
        <p className="rounded-[20px] bg-card px-4 py-5 text-sm text-muted-foreground">{empty}</p>
      ) : (
        <List>{children}</List>
      )}
    </ListSection>
  )
}
