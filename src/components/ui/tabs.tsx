import { Tabs as TabsPrimitive } from "@base-ui/react/tabs"
import { cva, type VariantProps } from "class-variance-authority"

import { cn } from "@/lib/utils"

function Tabs({ className, orientation = "horizontal", ...props }: TabsPrimitive.Root.Props) {
  return (
    <TabsPrimitive.Root
      data-slot="tabs"
      data-orientation={orientation}
      className={cn("group/tabs flex data-horizontal:flex-col", className)}
      {...props}
    />
  )
}

// `default` is Material's primary tabs: they switch between the parts of a
// screen. `connected` is its connected button group: it changes how one
// part is shown (a period, a way to count), so it reads as a control.
// On phones the first kind goes from edge to edge: its negative margin
// matches the page's side padding.
const tabsListVariants = cva("group/tabs-list flex w-full", {
  variants: {
    variant: {
      default: "h-12 border-b max-sm:-mx-4 max-sm:w-[calc(100%+2rem)]",
      connected: "min-h-10 flex-wrap gap-0.5",
    },
  },
  defaultVariants: { variant: "default" },
})

function TabsList({
  className,
  variant = "default",
  children,
  ...props
}: TabsPrimitive.List.Props & VariantProps<typeof tabsListVariants>) {
  return (
    <TabsPrimitive.List
      data-slot="tabs-list"
      data-variant={variant}
      className={cn("relative", tabsListVariants({ variant }), className)}
      {...props}
    >
      {children}
      {variant === "default" && (
        <TabsPrimitive.Indicator
          renderBeforeHydration={false}
          className="absolute bottom-0 left-0 h-[3px] w-(--active-tab-width) translate-x-(--active-tab-left) px-[calc((var(--active-tab-width)-3rem)/2)] transition-[translate,width] duration-300 ease-[cubic-bezier(0.05,0.7,0.1,1)] motion-reduce:transition-none"
        >
          <span className="block h-full w-12 rounded-t-full bg-primary" />
        </TabsPrimitive.Indicator>
      )}
    </TabsPrimitive.List>
  )
}

function TabsTrigger({ className, ...props }: TabsPrimitive.Tab.Props) {
  return (
    <TabsPrimitive.Tab
      data-slot="tabs-trigger"
      className={cn(
        "relative inline-flex h-full min-w-0 flex-1 items-center justify-center gap-1.5 px-3 text-sm font-medium whitespace-nowrap text-muted-foreground transition-[color,background-color,border-radius] duration-200 outline-none select-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset disabled:pointer-events-none disabled:opacity-40 aria-disabled:pointer-events-none aria-disabled:opacity-40 [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-[1.125rem]",
        "group-data-[variant=default]/tabs-list:sm:min-w-32 group-data-[variant=default]/tabs-list:sm:flex-none group-data-[variant=default]/tabs-list:sm:px-6 group-data-[variant=default]/tabs-list:hover:bg-foreground/5 group-data-[variant=default]/tabs-list:active:bg-foreground/10 group-data-[variant=default]/tabs-list:data-active:text-primary",
        "group-data-[variant=connected]/tabs-list:state-layer group-data-[variant=connected]/tabs-list:h-auto group-data-[variant=connected]/tabs-list:min-h-10 group-data-[variant=connected]/tabs-list:min-w-fit group-data-[variant=connected]/tabs-list:rounded-lg group-data-[variant=connected]/tabs-list:bg-muted group-data-[variant=connected]/tabs-list:first:rounded-l-[20px] group-data-[variant=connected]/tabs-list:last:rounded-r-[20px] group-data-[variant=connected]/tabs-list:after:absolute group-data-[variant=connected]/tabs-list:after:inset-x-0 group-data-[variant=connected]/tabs-list:after:-inset-y-1 group-data-[variant=connected]/tabs-list:data-active:rounded-[20px] group-data-[variant=connected]/tabs-list:data-active:bg-primary group-data-[variant=connected]/tabs-list:data-active:text-primary-foreground group-data-[variant=connected]/tabs-list:data-active:focus-visible:ring-primary-foreground",
        className,
      )}
      {...props}
    />
  )
}

function TabsContent({ className, ...props }: TabsPrimitive.Panel.Props) {
  return (
    <TabsPrimitive.Panel
      data-slot="tabs-content"
      className={cn("flex-1 text-sm outline-none", className)}
      {...props}
    />
  )
}

export { Tabs, TabsList, TabsTrigger, TabsContent, tabsListVariants }
