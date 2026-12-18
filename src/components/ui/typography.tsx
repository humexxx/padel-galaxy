/**
 * Typography primitives for Padel Galaxy.
 *
 * Scale mirrors the shadcn/ui Typography reference exactly so headings and
 * body text stay aligned with the rest of the shadcn-based UI components.
 *
 * Keep variants in sync with allstars-galaxy/components/ui/typography.tsx.
 */
import * as React from "react"
import { cva, type VariantProps } from "class-variance-authority"
import { Slot } from "@radix-ui/react-slot"

import { cn } from "@/lib/utils"

const headingVariants = cva("text-foreground text-balance", {
  variants: {
    level: {
      // Material's type scale: large type is regular weight, and weight
      // only steps up to medium for titles.
      display: "text-[2.75rem] leading-[1.15] font-normal tracking-tight lg:text-[3.5rem]",
      h1: "text-[1.75rem] leading-9 font-normal sm:text-[2rem] sm:leading-10",
      h2: "text-2xl leading-8 font-normal",
      h3: "text-[1.375rem] leading-7 font-normal",
      h4: "text-lg leading-6 font-medium",
      h5: "text-base leading-6 font-medium tracking-[0.005em]",
      h6: "text-sm leading-5 font-medium tracking-[0.01em]",
    },
  },
  defaultVariants: {
    level: "h2",
  },
})

type HeadingTag = "h1" | "h2" | "h3" | "h4" | "h5" | "h6" | "p" | "span" | "div"

type HeadingProps = React.HTMLAttributes<HTMLHeadingElement> &
  VariantProps<typeof headingVariants> & {
    as?: HeadingTag
    asChild?: boolean
  }

function defaultTagForLevel(level: HeadingProps["level"]): HeadingTag {
  switch (level) {
    case "display":
    case "h1":
      return "h1"
    case "h2":
      return "h2"
    case "h3":
      return "h3"
    case "h4":
      return "h4"
    case "h5":
      return "h5"
    case "h6":
      return "h6"
    default:
      return "h2"
  }
}

function Heading({
  className,
  level = "h2",
  as,
  asChild = false,
  ...props
}: HeadingProps) {
  const Comp = asChild ? Slot : ((as ?? defaultTagForLevel(level)) as HeadingTag)

  return (
    <Comp
      data-slot="heading"
      data-level={level}
      className={cn(headingVariants({ level, className }))}
      {...props}
    />
  )
}

const textVariants = cva("", {
  variants: {
    variant: {
      lead: "text-xl text-muted-foreground",
      body: "text-base leading-7 text-foreground",
      "body-lg": "text-base leading-7 text-foreground",
      large: "text-lg font-semibold text-foreground",
      muted: "text-sm text-muted-foreground",
      small: "text-sm font-medium leading-none text-foreground",
    },
    weight: {
      normal: "font-normal",
      medium: "font-medium",
      semibold: "font-semibold",
      bold: "font-bold",
    },
  },
  defaultVariants: {
    variant: "body",
  },
})

type TextProps = React.HTMLAttributes<HTMLElement> &
  VariantProps<typeof textVariants> & {
    as?: "p" | "span" | "div" | "label"
    asChild?: boolean
  }

function Text({
  className,
  variant,
  weight,
  as = "p",
  asChild = false,
  ...props
}: TextProps) {
  const Comp = asChild ? Slot : as
  return (
    <Comp
      data-slot="text"
      data-variant={variant ?? "body"}
      className={cn(textVariants({ variant, weight, className }))}
      {...props}
    />
  )
}

const eyebrowVariants = cva(
  "text-xs font-semibold uppercase tracking-wider text-muted-foreground",
)

type EyebrowProps = React.HTMLAttributes<HTMLElement> & {
  as?: "p" | "span" | "div"
  asChild?: boolean
}

function Eyebrow({
  className,
  as = "span",
  asChild = false,
  ...props
}: EyebrowProps) {
  const Comp = asChild ? Slot : as
  return (
    <Comp
      data-slot="eyebrow"
      className={cn(eyebrowVariants(), className)}
      {...props}
    />
  )
}

type CodeProps = React.HTMLAttributes<HTMLElement> & {
  asChild?: boolean
}

function Code({ className, asChild = false, ...props }: CodeProps) {
  const Comp = asChild ? Slot : "code"
  return (
    <Comp
      data-slot="code"
      className={cn(
        "relative rounded bg-muted px-[0.3rem] py-[0.2rem] font-mono text-sm font-semibold tabular-nums text-foreground",
        className,
      )}
      {...props}
    />
  )
}

type MonoProps = React.HTMLAttributes<HTMLElement> & {
  as?: "span" | "div" | "p"
  asChild?: boolean
}

function Mono({ className, as = "span", asChild = false, ...props }: MonoProps) {
  const Comp = asChild ? Slot : as
  return (
    <Comp
      data-slot="mono"
      className={cn("font-mono tabular-nums", className)}
      {...props}
    />
  )
}

export { Heading, Text, Eyebrow, Code, Mono, headingVariants, textVariants }
