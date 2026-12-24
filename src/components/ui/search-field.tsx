import * as React from "react"

import { CloseIcon, SearchIcon } from "@/components/icons"
import { Button } from "@/components/ui/button"
import { cn } from "@/lib/utils"

/** Search inside a part of a page. A page's own search goes in its header
 *  (`PageHeader search`). */
export function SearchField({
  className,
  ref,
  onClear,
  ...props
}: React.ComponentProps<"input"> & {
  /** Runs when its × is pressed. */
  onClear: () => void
}) {
  const inputRef = React.useRef<HTMLInputElement>(null)
  React.useImperativeHandle(ref, () => inputRef.current!)
  return (
    <div className={cn("relative w-full", className)}>
      <SearchIcon className="pointer-events-none absolute top-1/2 left-4 -translate-y-1/2 text-muted-foreground" />
      <input
        ref={inputRef}
        type="search"
        autoComplete="off"
        autoCorrect="off"
        autoCapitalize="none"
        spellCheck={false}
        className="h-12 w-full rounded-full bg-muted px-13 text-base outline-none placeholder:text-muted-foreground focus-visible:ring-2 focus-visible:ring-primary [&::-webkit-search-cancel-button]:hidden"
        aria-label={props.placeholder?.replace(/…$/, "")}
        {...props}
      />
      {props.value && (
        <Button
          type="button"
          variant="ghost"
          size="icon"
          aria-label="Borrar búsqueda"
          className="absolute top-1/2 right-0 -translate-y-1/2 text-muted-foreground sm:right-1"
          onClick={() => {
            onClear()
            inputRef.current?.focus()
          }}
        >
          <CloseIcon />
        </Button>
      )}
    </div>
  )
}
