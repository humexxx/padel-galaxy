import * as React from "react"

import { GroupIcon, RepeatIcon } from "@/components/icons"
import { ChoiceButtons } from "@/components/ui/choice-buttons"
import { FORMAT_DESCRIPTIONS, FORMAT_LABELS } from "@/lib/pozo/format"
import type { PozoFormat } from "@/lib/pozo/types"

const MODES = [
  { value: "americano" as const, label: FORMAT_LABELS.americano, icon: RepeatIcon },
  { value: "parejas" as const, label: FORMAT_LABELS.parejas, icon: GroupIcon },
]

/** How the pozo is played, with what the chosen way means under it. */
export function ModePicker({
  value,
  onChange,
}: {
  value: PozoFormat
  onChange: (value: PozoFormat) => void
}) {
  const helpId = React.useId()
  return (
    <div className="space-y-2">
      <ChoiceButtons
        label="Modo"
        describedBy={helpId}
        value={value}
        options={MODES}
        onChange={onChange}
      />
      <p id={helpId} aria-live="polite" className="px-4 text-sm text-pretty text-muted-foreground">
        {FORMAT_DESCRIPTIONS[value]}
      </p>
    </div>
  )
}
