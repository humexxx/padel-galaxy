import * as React from "react"

import { cn } from "@/lib/utils"

/**
 * The outline of a `TextField` for something that is chosen, not typed. Its
 * child is the `peer` button that opens the list; the label is always up in
 * the outline, because the button always has something to say.
 */
export function FieldOutline({
  label,
  supporting,
  error,
  helpId,
  disabled,
  children,
}: {
  label?: string
  supporting?: React.ReactNode
  /** Replaces the supporting text and turns the field red. */
  error?: React.ReactNode
  /** For the text under the field, so that the button can point to it. */
  helpId?: string
  disabled?: boolean
  children: React.ReactNode
}) {
  const help = error ?? supporting
  return (
    <div data-slot="field-outline" className="w-full">
      <div className="relative flex h-14 items-center">
        {children}
        <fieldset
          aria-hidden
          className={cn(
            "pointer-events-none absolute inset-x-0 -top-1.5 bottom-0 rounded-lg border px-3 text-muted-foreground transition-colors",
            "peer-focus-visible:border-2 peer-focus-visible:px-[11px] peer-aria-expanded:border-2 peer-aria-expanded:px-[11px]",
            error
              ? "border-destructive text-destructive"
              : "border-input peer-hover:border-foreground peer-focus-visible:border-primary peer-focus-visible:text-primary peer-aria-expanded:border-primary peer-aria-expanded:text-primary",
            disabled && "opacity-40",
          )}
        >
          {label && <legend className="h-3 px-1 text-xs leading-3">{label}</legend>}
        </fieldset>
      </div>
      {help && (
        <p
          id={helpId}
          role={error ? "alert" : undefined}
          className={cn("px-4 pt-1 text-xs", error ? "text-destructive" : "text-muted-foreground")}
        >
          {help}
        </p>
      )}
    </div>
  )
}
