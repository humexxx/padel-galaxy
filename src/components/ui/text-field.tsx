import * as React from "react"

import { cn } from "@/lib/utils"

type SharedProps = {
  label: string
  /** Under the field: what to write, or why it matters. */
  supporting?: React.ReactNode
  /** Replaces the supporting text and turns the field red. */
  error?: React.ReactNode
  /** Example shown once the field has focus and the label is out of the way. */
  example?: string
  inputClassName?: string
}

type TextFieldProps = Omit<React.ComponentProps<"input">, "placeholder"> &
  SharedProps & {
    /** An icon button inside the field, at the end (show password). */
    trailing?: React.ReactNode
  }

type TextAreaFieldProps = Omit<React.ComponentProps<"textarea">, "placeholder"> & SharedProps

const controlClass =
  "peer min-w-0 flex-1 rounded-lg bg-transparent px-4 text-base outline-none placeholder:text-transparent focus:placeholder:text-muted-foreground/70 disabled:opacity-40"

/**
 * Material's outlined text field: the label rests inside the empty field
 * and moves up into the outline when there's something to read there.
 */
export function TextField({
  id,
  label,
  supporting,
  error,
  trailing,
  example,
  className,
  inputClassName,
  ...props
}: TextFieldProps) {
  const field = useField(id, { label, supporting, error, disabled: props.disabled })
  return (
    <div data-slot="text-field" className={cn("w-full", className)}>
      <div className="relative flex h-14 items-center">
        <input
          {...field.control}
          // A blank placeholder is what lets CSS tell "empty" from "filled".
          placeholder={example ?? " "}
          className={cn(controlClass, "h-full", trailing && "pr-1", inputClassName)}
          {...props}
        />
        {field.outline}
        {trailing && <span className="relative z-10 flex items-center pr-1">{trailing}</span>}
      </div>
      {field.help}
    </div>
  )
}

/** The same field for longer texts. It grows with what is written in it. */
export function TextAreaField({
  id,
  label,
  supporting,
  error,
  example,
  className,
  inputClassName,
  ...props
}: TextAreaFieldProps) {
  const field = useField(id, { label, supporting, error, disabled: props.disabled })
  return (
    <div data-slot="text-field" className={cn("w-full", className)}>
      <div className="relative flex">
        <textarea
          {...field.control}
          rows={2}
          placeholder={example ?? " "}
          className={cn(controlClass, "field-sizing-content min-h-24 resize-none py-4", inputClassName)}
          {...props}
        />
        {field.outline}
      </div>
      {field.help}
    </div>
  )
}

function useField(
  id: string | undefined,
  { label, supporting, error, disabled }: SharedProps & { disabled?: boolean },
) {
  const generatedId = React.useId()
  const controlId = id ?? generatedId
  const helpId = `${controlId}-help`
  const help = error ?? supporting
  return {
    control: {
      id: controlId,
      "aria-invalid": error ? true : undefined,
      "aria-describedby": help ? helpId : undefined,
    } as const,
    outline: (
      <>
        <label
          htmlFor={controlId}
          className={cn(
            "pointer-events-none absolute top-4 left-4 max-w-[calc(100%-2rem)] origin-left truncate text-base leading-6 text-muted-foreground transition-[translate,scale,color] duration-150 ease-out",
            "peer-focus:-translate-y-7 peer-focus:scale-75 peer-not-placeholder-shown:-translate-y-7 peer-not-placeholder-shown:scale-75",
            error ? "text-destructive" : "peer-focus:text-primary",
            disabled && "opacity-40",
          )}
        >
          {label}
        </label>
        {/* The legend is the gap in the outline the label moves into. */}
        <fieldset
          aria-hidden
          className={cn(
            "pointer-events-none absolute inset-x-0 -top-1.5 bottom-0 rounded-lg border px-3 transition-colors",
            "peer-focus:border-2 peer-focus:px-[11px] peer-focus:[&>legend]:max-w-full peer-not-placeholder-shown:[&>legend]:max-w-full",
            error ? "border-destructive" : "border-input peer-hover:border-foreground peer-focus:border-primary",
            disabled && "opacity-40",
          )}
        >
          <legend className="invisible h-3 max-w-0 overflow-hidden text-xs whitespace-nowrap transition-[max-width] duration-100">
            <span className="px-1">{label}</span>
          </legend>
        </fieldset>
      </>
    ),
    help: help && (
      <p
        id={helpId}
        role={error ? "alert" : undefined}
        className={cn("px-4 pt-1 text-xs", error ? "text-destructive" : "text-muted-foreground")}
      >
        {help}
      </p>
    ),
  }
}
