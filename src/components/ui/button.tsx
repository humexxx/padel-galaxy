import * as React from "react"
import { Button as ButtonPrimitive } from "@base-ui/react/button"
import { Slot } from "@radix-ui/react-slot"
import { cva, type VariantProps } from "class-variance-authority"

import { cn } from "@/lib/utils"

// Material 3 buttons: 48 px tall under a thumb and 40 px with a pointer.
// `default` is filled, `secondary` tonal, `outline` outlined and `ghost` a
// text or icon button. Pressing one squares its corners a little, Material's
// way of acknowledging the touch.
const buttonVariants = cva(
  "inline-flex shrink-0 items-center justify-center rounded-[1.75rem] border border-transparent bg-clip-padding text-sm font-medium whitespace-nowrap transition-[background-color,box-shadow,color,border-color,border-radius] duration-200 outline-none select-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background active:rounded-xl disabled:pointer-events-none disabled:opacity-40 aria-disabled:pointer-events-none aria-disabled:opacity-40 aria-invalid:border-destructive [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-5",
  {
    variants: {
      variant: {
        default:
          "bg-primary text-primary-foreground hover:bg-primary/92 hover:shadow-elevation-1 active:bg-primary/85 active:shadow-none",
        outline:
          "border-input bg-transparent text-primary hover:bg-primary/8 active:bg-primary/12 aria-expanded:bg-primary/8",
        secondary:
          "state-layer bg-secondary text-secondary-foreground hover:shadow-elevation-1 active:shadow-none aria-expanded:bg-secondary/85",
        ghost: "hover:bg-foreground/8 active:bg-foreground/12 aria-expanded:bg-foreground/8",
        destructive:
          "state-layer bg-destructive text-destructive-foreground hover:shadow-elevation-1 active:shadow-none",
        "destructive-tonal":
          "state-layer bg-destructive-container text-destructive-container-foreground hover:shadow-elevation-1 active:shadow-none",
        link: "text-primary underline-offset-4 hover:underline",
      },
      size: {
        default: "h-12 gap-2 px-6 has-[>svg:first-child]:pl-4 has-[>svg:last-child]:pr-4 sm:h-10 pointer-coarse:h-12",
        sm: "h-10 gap-1.5 px-4 has-[>svg:first-child]:pl-3 has-[>svg:last-child]:pr-3 sm:h-9 [&_svg:not([class*='size-'])]:size-[1.125rem]",
        lg: "min-h-14 gap-2 px-8 py-1 text-base whitespace-normal has-[>svg:first-child]:pl-6 has-[>svg:last-child]:pr-6 sm:min-h-12",
        icon: "size-12 sm:size-10 pointer-coarse:size-12 [&_svg:not([class*='size-'])]:size-6",
        "icon-sm": "size-10 sm:size-9 [&_svg:not([class*='size-'])]:size-5",
      },
    },
    defaultVariants: {
      variant: "default",
      size: "default",
    },
  },
)

type ButtonProps = ButtonPrimitive.Props &
  VariantProps<typeof buttonVariants> & {
    asChild?: boolean
  }

// An icon says nothing to who doesn't know it: `TooltipLayer` shows the name
// of whatever has this attribute.
function tooltipFor(size: ButtonProps["size"]) {
  return size === "icon" || size === "icon-sm" ? { "data-tooltip": "" } : undefined
}

function Button({
  className,
  variant = "default",
  size = "default",
  asChild = false,
  ...props
}: ButtonProps) {
  if (asChild) {
    return (
      <Slot
        data-slot="button"
        {...tooltipFor(size)}
        className={cn(buttonVariants({ variant, size, className }))}
        {...(props as React.ComponentProps<typeof Slot>)}
      />
    )
  }
  return (
    <ButtonPrimitive
      data-slot="button"
      {...tooltipFor(size)}
      className={cn(buttonVariants({ variant, size, className }))}
      {...props}
    />
  )
}

export { Button, buttonVariants }
export type { ButtonProps }
