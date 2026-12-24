import * as React from "react"
import { Radio } from "@base-ui/react/radio"

import { CheckCircleIcon } from "@/components/icons"
import { RadioGroup } from "@/components/ui/radio-group"
import { cn } from "@/lib/utils"

type Choice<T extends string> = {
  value: T
  label: string
  /** A few words under the label. */
  supporting?: string
  /** Read instead of the texts, when together they don't make a sentence. */
  name?: string
  /** An icon or a drawing. It takes the tile's colour. */
  visual: React.ReactNode
}

/**
 * One choice out of three, each big enough to be a picture. Drawn as a row
 * of the list below or above it: the picked tile is told by its colour, its
 * rounder shape and a check.
 */
export function ChoiceTiles<T extends string>({
  label,
  describedBy,
  value,
  onChange,
  choices,
  disabled,
  joined,
}: {
  /** Names the group for screen readers. */
  label: string
  describedBy?: string
  /** Null while it isn't known yet. */
  value: T | null
  onChange: (value: T) => void
  choices: Choice<T>[]
  disabled?: boolean
  /** A list follows right below: the bottom corners belong to its last row. */
  joined?: boolean
}) {
  return (
    <RadioGroup
      aria-label={label}
      aria-describedby={describedBy}
      value={value}
      onValueChange={(next) => onChange(next as T)}
      disabled={disabled}
      className="grid grid-cols-3 gap-0.5"
    >
      {choices.map((choice) => (
        <Radio.Root
          key={choice.value}
          value={choice.value}
          aria-label={choice.name}
          className={cn(
            "group/tile relative flex min-w-0 flex-col not-data-disabled:cursor-pointer items-center gap-3 rounded-[4px] bg-card px-2 py-4 text-center text-muted-foreground transition-[background-color,border-radius] duration-200 outline-none select-none",
            "not-data-checked:hover:bg-[color-mix(in_srgb,var(--foreground)_5%,var(--card))] data-checked:hover:bg-[color-mix(in_srgb,var(--secondary-foreground)_5%,var(--secondary))]",
            "not-data-disabled:not-data-checked:active:bg-[color-mix(in_srgb,var(--foreground)_10%,var(--card))] not-data-disabled:data-checked:active:bg-[color-mix(in_srgb,var(--secondary-foreground)_10%,var(--secondary))]",
            "focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset",
            joined
              ? "first-of-type:rounded-tl-[20px] last-of-type:rounded-tr-[20px]"
              : "first-of-type:rounded-l-[20px] last-of-type:rounded-r-[20px]",
            "data-checked:rounded-[20px] data-checked:bg-secondary data-checked:text-secondary-foreground",
          )}
        >
          <CheckCircleIcon
            filled
            className="absolute top-1.5 right-1.5 z-10 size-5 scale-75 rounded-full bg-secondary text-primary opacity-0 transition-[opacity,scale] duration-200 group-data-checked/tile:scale-100 group-data-checked/tile:opacity-100"
          />
          {choice.visual}
          <span className="max-w-full">
            <span className="block truncate text-sm leading-5 font-medium text-foreground group-data-checked/tile:text-secondary-foreground">
              {choice.label}
            </span>
            {choice.supporting && (
              <span className="block text-xs leading-4">{choice.supporting}</span>
            )}
          </span>
        </Radio.Root>
      ))}
    </RadioGroup>
  )
}
