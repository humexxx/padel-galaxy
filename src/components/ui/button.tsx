import * as React from "react"
import { Button as ButtonPrimitive } from "@base-ui/react/button"
import { Slot } from "@radix-ui/react-slot"
import { cva, type VariantProps } from "class-variance-authority"

import { cn } from "@/lib/utils"

// Material 3 buttons: pill-shaped, 48 px tall under a thumb and 40 px with a
// pointer. `default` is filled, `secondary` tonal, `outline` outlined and
// `ghost` a text/icon button whose hover is a state layer, not a fill.
const buttonVariants = cva(
  "group/button inline-flex shrink-0 items-center justify-center rounded-full border border-transparent bg-clip-padding text-sm font-medium tracking-[0.01em] whitespace-nowrap transition-[background-color,box-shadow,color,border-color] duration-150 outline-none select-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background disabled:pointer-events-none disabled:opacity-40 aria-invalid:border-destructive [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-[1.125rem]",
  {
    variants: {
      variant: {
        default:
          "bg-primary text-primary-foreground hover:bg-primary/92 hover:shadow-elevation-1 active:bg-primary/85 active:shadow-none",
        outline:
          "border-input/60 bg-transparent text-primary hover:bg-primary/8 active:bg-primary/12 aria-expanded:bg-primary/8",
        secondary:
          "bg-secondary text-secondary-foreground hover:bg-secondary/85 hover:shadow-elevation-1 active:shadow-none aria-expanded:bg-secondary/85",
        ghost:
          "hover:bg-foreground/8 active:bg-foreground/12 aria-expanded:bg-foreground/8",
        destructive:
          "bg-destructive text-destructive-foreground hover:bg-destructive/92 hover:shadow-elevation-1 active:shadow-none",
        link: "text-primary underline-offset-4 hover:underline",
      },
      size: {
        default:
          "h-12 gap-2 px-6 sm:h-10 has-data-[icon=inline-end]:pr-4 has-data-[icon=inline-start]:pl-4",
        xs: "h-7 gap-1 px-3 text-xs [&_svg:not([class*='size-'])]:size-3.5",
        sm: "h-10 gap-1.5 px-4 sm:h-9 text-[0.8125rem] [&_svg:not([class*='size-'])]:size-4",
        lg: "h-14 gap-2 px-8 text-base sm:h-12",
        icon: "size-12 sm:size-10 [&_svg:not([class*='size-'])]:size-5",
        "icon-xs": "size-7 [&_svg:not([class*='size-'])]:size-3.5",
        "icon-sm": "size-10 sm:size-9",
        "icon-lg": "size-12 [&_svg:not([class*='size-'])]:size-6",
      },
    },
    defaultVariants: {
      variant: "default",
      size: "default",
    },
  }
)

type ButtonProps = ButtonPrimitive.Props &
  VariantProps<typeof buttonVariants> & {
    asChild?: boolean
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
        className={cn(buttonVariants({ variant, size, className }))}
        {...(props as React.ComponentProps<typeof Slot>)}
      />
    )
  }
  return (
    <ButtonPrimitive
      data-slot="button"
      className={cn(buttonVariants({ variant, size, className }))}
      {...props}
    />
  )
}

export { Button, buttonVariants }
export type { ButtonProps }
