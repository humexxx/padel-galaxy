import * as React from "react"

import { CheckIcon, PersonAddIcon } from "@/components/icons"
import {
  isChosen,
  playerOptions,
  type PlayerOption,
} from "@/components/pozo/form/player-options"
import type { PlayerSelection } from "@/components/pozo/player-combobox"
import { EmptyState } from "@/components/ui/empty-state"
import { Monogram } from "@/components/ui/monogram"
import { SearchField } from "@/components/ui/search-field"
import { Skeleton } from "@/components/ui/skeleton"
import type { PlayerRecord } from "@/lib/players"
import { cn } from "@/lib/utils"

type Props = {
  query: string
  onQueryChange: (query: string) => void
  players: PlayerRecord[]
  /** The latest to play first: they open the list. */
  recentIds?: ReadonlySet<string>
  chosen: PlayerSelection[]
  /** Several can be chosen, and choosing one doesn't close anything. */
  multiple?: boolean
  /** See `playerOptions`. */
  ownerId?: string
  loading?: boolean
  /** `picked` is false when Enter took the first result by itself, without
   *  the user pointing at it. */
  onChoose: (player: PlayerSelection, picked: boolean) => void
  /** Said at the end of a chosen player's row: "Pareja 2". */
  noteOf?: (player: PlayerSelection) => string | undefined
  /** Said at the end of the field while nothing is typed. */
  status?: React.ReactNode
  className?: string
  listClassName?: string
  /** Goes between the field and the list. */
  children?: React.ReactNode
}

/** After a search the whole list comes back under the finger that chose. A
 *  second tap that soon was meant for the first one. */
const GHOST_TAP_MS = 350

/** A search field and the players under it, the recent ones first. */
export function PlayerSearch({
  query,
  onQueryChange,
  players,
  recentIds,
  chosen,
  multiple,
  ownerId,
  loading,
  onChoose,
  noteOf,
  status,
  className,
  listClassName,
  children,
}: Props) {
  const id = React.useId()
  const fieldRef = React.useRef<HTMLInputElement>(null)
  const scrollerRef = React.useRef<HTMLDivElement>(null)
  const searchedAt = React.useRef(0)
  const dragging = React.useRef(false)
  // A phone's keyboard would cover half of the people who played last time, and
  // most of today's are among them. Without them, typing is the way to go.
  const [typeFirst] = React.useState(!loading && !recentIds?.size)
  // The option the arrow keys are on.
  const [cursor, setCursor] = React.useState<number | null>(null)

  const { sections, hidden } = React.useMemo(
    () => playerOptions({ players, recentIds, chosen, multiple, ownerId, query }),
    [players, recentIds, chosen, multiple, ownerId, query],
  )
  const options = sections.flatMap((s) => s.options)
  const searching = query.trim().length > 0
  const current = cursor ?? (searching ? 0 : -1)
  const optionId = (index: number) => `${id}-${index}`

  function search(text: string) {
    onQueryChange(text)
    setCursor(null)
    searchedAt.current = 0
    if (scrollerRef.current) scrollerRef.current.scrollTop = 0
  }

  function choose(option: PlayerOption, picked: boolean) {
    onChoose(option.player, picked)
    if (!searching) return
    search("")
    searchedAt.current = Date.now()
  }

  function handleKeyDown(e: React.KeyboardEvent<HTMLInputElement>) {
    if (e.nativeEvent.isComposing) return
    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      e.preventDefault()
      if (options.length === 0) return
      const step = e.key === "ArrowDown" ? 1 : -1
      const next = Math.min(options.length - 1, Math.max(0, current + step))
      setCursor(next)
      document.getElementById(optionId(next))?.scrollIntoView({ block: "nearest" })
    } else if (e.key === "Enter") {
      e.preventDefault()
      const option = options[current]
      if (option) choose(option, cursor !== null)
      // Nothing else to type: away with the phone's keyboard.
      else if (document.documentElement.dataset.keyboard === "open") e.currentTarget.blur()
    } else if (e.key === "Escape" && query) {
      e.stopPropagation()
      search("")
    }
  }

  let index = -1
  return (
    <div className={cn("flex min-h-0 flex-1 flex-col gap-3", className)}>
      <div className="relative shrink-0">
        <SearchField
          ref={fieldRef}
          autoFocus={typeFirst}
          role="combobox"
          aria-expanded={options.length > 0}
          aria-controls={id}
          aria-autocomplete="list"
          aria-activedescendant={options[current] ? optionId(current) : undefined}
          value={query}
          onChange={(e) => search(e.target.value)}
          onClear={() => search("")}
          onKeyDown={handleKeyDown}
          placeholder="Buscar o crear…"
          autoCapitalize="words"
          // The longest name the rules accept.
          maxLength={80}
          // "next" would move the focus on Android instead of sending Enter.
          enterKeyHint="enter"
        />
        <span
          aria-live="polite"
          className="pointer-events-none absolute top-1/2 right-4 -translate-y-1/2 text-sm text-muted-foreground"
        >
          {!query && status}
        </span>
      </div>
      {children}
      <div
        ref={scrollerRef}
        // Going through the list by hand puts the phone's keyboard away.
        onTouchStart={() => (dragging.current = true)}
        onTouchEnd={() => (dragging.current = false)}
        onScroll={() => dragging.current && fieldRef.current?.blur()}
        className={cn("min-h-0 flex-1 overflow-y-auto overscroll-contain", listClassName)}
      >
        {loading ? (
          <OptionsSkeleton />
        ) : (
          options.length === 0 && (
            <EmptyState
              icon={PersonAddIcon}
              title={multiple ? "Escribí los nombres" : "Escribí el nombre"}
              className="py-8"
            >
              {multiple ? "Quedan guardados" : "Queda guardado"} para la próxima vez
            </EmptyState>
          )
        )}
        <div
          id={id}
          role="listbox"
          aria-label="Jugadores"
          aria-multiselectable={multiple}
          hidden={loading || options.length === 0}
        >
          {!loading &&
            sections.map(({ title, options }, s) => (
              <div
                key={title ?? "results"}
                role="group"
                aria-labelledby={title && `${id}-title-${s}`}
                className="flex flex-col gap-0.5 pb-4"
              >
                {title && (
                  <span
                    id={`${id}-title-${s}`}
                    role="presentation"
                    className="px-4 pt-1 pb-1.5 text-sm font-medium text-muted-foreground"
                  >
                    {title}
                  </span>
                )}
                {options.map((option) => {
                  const i = ++index
                  return (
                    <OptionRow
                      key={option.player.id ?? (option.create ? "create" : option.player.name)}
                      id={optionId(i)}
                      option={option}
                      chosen={isChosen(option, chosen)}
                      note={noteOf?.(option.player)}
                      highlight={i !== current ? "none" : cursor === null ? "first" : "cursor"}
                      onChoose={() => {
                        if (Date.now() - searchedAt.current > GHOST_TAP_MS) choose(option, true)
                      }}
                    />
                  )
                })}
              </div>
            ))}
        </div>
        {!loading && hidden > 0 && (
          <p className="px-4 pb-6 text-center text-sm text-muted-foreground">
            Hay {hidden} más. Buscalos por nombre.
          </p>
        )}
      </div>
    </div>
  )
}

/** As tall as what takes its place, so that nothing moves when it arrives. */
function OptionsSkeleton() {
  return (
    <div role="status" aria-busy="true" aria-label="Cargando">
      <div aria-hidden className="flex flex-col gap-0.5">
        <Skeleton className="mx-4 mt-2 mb-2.5 h-3 w-20" />
        {Array.from({ length: 8 }, (_, i) => (
          <div
            key={i}
            className="flex h-14 shrink-0 items-center gap-4 rounded-[4px] bg-card px-4 nth-2:rounded-t-[20px] last:rounded-b-[20px]"
          >
            <Skeleton className="size-10 shrink-0 rounded-full" />
            <Skeleton className="h-4 w-2/5" />
          </div>
        ))}
      </div>
    </div>
  )
}

function OptionRow({
  id,
  option,
  chosen,
  note,
  highlight,
  onChoose,
}: {
  id: string
  option: PlayerOption
  chosen: boolean
  note?: string
  /** `first` is what Enter takes; `cursor`, where the arrow keys are. */
  highlight: "none" | "first" | "cursor"
  onChoose: () => void
}) {
  const { player, create, linked } = option
  return (
    <div
      id={id}
      role="option"
      aria-selected={chosen}
      // The field keeps the focus, and the phone's keyboard stays as it was.
      onMouseDown={(e) => e.preventDefault()}
      onClick={onChoose}
      className={cn(
        "flex min-h-14 cursor-pointer items-center gap-4 rounded-[4px] px-4 py-2 transition-colors select-none [span+&]:rounded-t-[20px] first:rounded-t-[20px] last:rounded-b-[20px]",
        chosen
          ? "state-layer bg-secondary text-secondary-foreground"
          : "bg-card text-card-foreground hover:bg-[color-mix(in_srgb,var(--foreground)_5%,var(--card))] active:bg-[color-mix(in_srgb,var(--foreground)_10%,var(--card))]",
        highlight === "first" && !chosen && "bg-accent",
        highlight === "cursor" && "ring-2 ring-ring ring-inset",
      )}
    >
      {create || chosen ? (
        <span
          className={cn(
            "flex size-10 shrink-0 items-center justify-center rounded-full",
            create
              ? "bg-secondary text-secondary-foreground"
              : "animate-in bg-primary text-primary-foreground duration-150 zoom-in-75 motion-reduce:animate-none",
          )}
        >
          {create ? <PersonAddIcon /> : <CheckIcon />}
        </span>
      ) : (
        <Monogram name={player.name} />
      )}
      <span className="min-w-0 flex-1 truncate text-base">
        {create ? `Crear «${player.name}»` : player.name}
      </span>
      {(note || linked) && (
        <span className={cn("shrink-0 text-xs", !chosen && "text-muted-foreground")}>
          {note ?? "Con cuenta"}
        </span>
      )}
    </div>
  )
}
