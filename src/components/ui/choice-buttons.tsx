import { Radio } from "@base-ui/react/radio"
import { RadioGroup } from "@base-ui/react/radio-group"

import type { IconComponent } from "@/components/icons"

type Props<T> = {
  /** Names the group for screen readers. */
  label: string
  /** The id of the text that explains the choice, if there is one. */
  describedBy?: string
  value: T
  options: { value: T; label: string; icon?: IconComponent }[]
  onChange: (value: T) => void
  disabled?: boolean
}

/** Material's connected buttons, for a field with a few short options. */
export function ChoiceButtons<T extends string | number>({
  label,
  describedBy,
  value,
  options,
  onChange,
  disabled,
}: Props<T>) {
  return (
    <RadioGroup
      aria-label={label}
      aria-describedby={describedBy}
      value={value}
      onValueChange={(next) => onChange(next as T)}
      disabled={disabled}
      className="flex min-h-12 flex-wrap gap-0.5"
    >
      {options.map(({ value, label, icon: Icon }) => (
        <Radio.Root
          key={value}
          value={value}
          nativeButton
          render={<button type="button" />}
          className="state-layer flex min-h-12 min-w-fit flex-1 items-center justify-center gap-2 rounded-lg bg-muted px-2 text-sm font-medium text-muted-foreground tabular-nums transition-[color,background-color,border-radius] duration-200 outline-none select-none first:rounded-l-3xl last:rounded-r-3xl focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset disabled:opacity-40 data-checked:rounded-3xl data-checked:bg-primary data-checked:text-primary-foreground data-checked:focus-visible:ring-primary-foreground"
        >
          {Icon && <Icon className="size-5 shrink-0" />}
          {label}
        </Radio.Root>
      ))}
    </RadioGroup>
  )
}
