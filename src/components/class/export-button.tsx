import { classCount } from "@/components/class/agenda-days"
import { CalendarAddOnIcon } from "@/components/icons"
import { Button } from "@/components/ui/button"
import { cn } from "@/lib/utils"

/** Hands what is coming, as filtered, to the calendar of the device. */
export function ExportButton({
  count,
  iconOnly,
  ...props
}: Omit<React.ComponentProps<typeof Button>, "children"> & {
  count: number
  /** At every width, and not only on phones. */
  iconOnly?: boolean
}) {
  return (
    <>
      <Button
        variant="ghost"
        size="icon"
        className={cn("pointer-coarse:size-12", !iconOnly && "sm:hidden")}
        aria-label={count > 0 ? `Agregar ${classCount(count)} al calendario` : "Agregar al calendario"}
        {...props}
      >
        <CalendarAddOnIcon />
      </Button>
      {!iconOnly && (
        <Button variant="outline" className="hidden sm:inline-flex" {...props}>
          <CalendarAddOnIcon />
          Agregar al calendario
        </Button>
      )}
    </>
  )
}
