import * as React from "react"

import { dateFromInputValue } from "@/lib/classes"

/** The month a calendar shows. Leafing through them moves nothing else; when
 *  the day being read moves, the calendar follows it. */
export function useFollowedMonth(day: string) {
  const [month, setMonth] = React.useState(() => dateFromInputValue(day))
  const [followed, setFollowed] = React.useState(day)
  if (day !== followed) {
    setFollowed(day)
    setMonth(dateFromInputValue(day))
  }
  return [month, setMonth] as const
}
