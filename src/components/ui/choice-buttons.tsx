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
      className="flex h-12 gap-0.5"
    >
      {options.map(({ value, label, icon: Icon }) => (
        <Radio.Root
          key={value}
          value={value}
          nativeButton
          render={<button type="button" />}
          className="flex min-w-0 flex-1 items-center justify-center gap-2 rounded-lg bg-muted px-2 text-sm font-medium text-muted-foreground tabular-nums transition-[color,background-color,border-radius] duration-200 outline-none select-none first:rounded-l-3xl last:rounded-r-3xl hover:bg-muted/70 focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset disabled:opacity-40 data-checked:rounded-3xl data-checked:bg-secondary data-checked:text-secondary-foreground data-checked:hover:bg-secondary/85"
        >
          {Icon && <Icon className="size-5 shrink-0" />}
          {label}
        </Radio.Root>
      ))}
    </RadioGroup>
  )
}
