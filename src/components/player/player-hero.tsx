import * as React from "react"

import { CheckCircleIcon } from "@/components/icons"
import { shortDate } from "@/components/player/history"
import { accountState } from "@/components/player/roster"
import { Monogram } from "@/components/ui/monogram"
import { Skeleton } from "@/components/ui/skeleton"
import type { PlayerRecord } from "@/lib/players"
import { cn } from "@/lib/utils"

const layout = "relative flex flex-col items-center gap-3 sm:flex-row sm:gap-6"

type Props = {
  player: PlayerRecord
  isSelf: boolean
  /** The one thing there may be to do with this player: invite them. */
  action?: React.ReactNode
  /** The name scrolled out of view, or back in: the bar shows it meanwhile. */
  onNameVisibleChange: (visible: boolean) => void
} & Sides

/** What the page's header puts at the sides on wider screens. */
type Sides = { afterArrow?: boolean; beforeMenu?: boolean }

// Margins, not padding: this is drawn over the arrow and the menu, and would
// take their clicks.
function sides({ afterArrow, beforeMenu }: Sides) {
  return cn(afterArrow && "sm:ml-12", beforeMenu && "sm:mr-12")
}

/** Who this is, like the top of a contact: initial, name, account. */
export function PlayerHero({
  player,
  isSelf,
  action,
  onNameVisibleChange,
  afterArrow,
  beforeMenu,
}: Props) {
  const nameRef = React.useRef<HTMLParagraphElement>(null)

  React.useEffect(() => {
    const observer = new IntersectionObserver((entries) =>
      onNameVisibleChange(entries[entries.length - 1].isIntersecting),
    )
    observer.observe(nameRef.current!)
    return () => observer.disconnect()
  }, [onNameVisibleChange])

  return (
    <section
      aria-labelledby="player-name"
      className={cn(layout, "text-center sm:text-left", sides({ afterArrow, beforeMenu }))}
    >
      <Monogram name={player.name} className="size-28 text-6xl sm:size-24 sm:text-5xl" />
      {/* Next to a long name the button goes under it before it squeezes it. */}
      <div className="flex w-full min-w-0 flex-col items-center gap-3 sm:flex-1 sm:flex-row sm:flex-wrap">
        <div className="w-full min-w-0 sm:w-auto sm:flex-[1_1_16rem]">
          <p
            // The page's heading, in the header, already says it.
            aria-hidden
            ref={nameRef}
            id="player-name"
            className="text-[1.75rem] leading-9 text-balance wrap-anywhere lg:text-4xl lg:leading-11"
          >
            {player.name}
          </p>
          <AccountLine player={player} isSelf={isSelf} />
        </div>
        {action}
      </div>
    </section>
  )
}

function AccountLine({ player, isSelf }: { player: PlayerRecord; isSelf: boolean }) {
  const state = accountState(player)
  return (
    <p className="mt-1 text-sm text-balance wrap-anywhere text-muted-foreground">
      {state === "linked" && (
        <span className="inline-flex items-center gap-1 align-top">
          <CheckCircleIcon filled className="size-[1.125rem] text-success" />
          {isSelf ? "Vinculado a tu cuenta" : "Con cuenta"}
        </span>
      )}
      {state === "invited" && (
        <>
          Invitación enviada{player.invitedEmail && ` a ${player.invitedEmail}`} el{" "}
          {shortDate(player.invitedAt!)}
        </>
      )}
      {state === "none" && "Todavía no tiene cuenta"}
    </p>
  )
}

export function PlayerHeroSkeleton({ afterArrow }: Sides) {
  return (
    <div aria-hidden className={cn(layout, sides({ afterArrow }))}>
      <Skeleton className="size-28 rounded-full sm:size-24" />
      <div className="flex flex-col items-center gap-2 py-1 sm:items-start">
        <Skeleton className="h-7 w-48" />
        <Skeleton className="h-4 w-32" />
      </div>
    </div>
  )
}
