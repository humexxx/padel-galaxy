import * as React from "react"
import { Input as InputPrimitive } from "@base-ui/react/input"

import { cn } from "@/lib/utils"

function Input({ className, type, ...props }: React.ComponentProps<"input">) {
  return (
    <InputPrimitive
      type={type}
      data-slot="input"
      className={cn(
        // Outlined text field: the border thickens to primary on focus
        // (an inset ring, so nothing shifts).
        "h-12 w-full min-w-0 rounded-lg border border-input/70 bg-transparent px-4 py-1 text-base transition-[border-color,box-shadow] outline-none sm:h-10 file:inline-flex file:h-6 file:border-0 file:bg-transparent file:text-sm file:font-medium file:text-foreground placeholder:text-muted-foreground hover:border-foreground/70 focus-visible:border-primary focus-visible:ring-1 focus-visible:ring-primary focus-visible:ring-inset disabled:pointer-events-none disabled:cursor-not-allowed disabled:opacity-40 aria-invalid:border-destructive aria-invalid:ring-1 aria-invalid:ring-destructive aria-invalid:ring-inset md:text-sm",
        className
      )}
      {...props}
    />
  )
}

export { Input }
