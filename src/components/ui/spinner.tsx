import { ProgressActivityIcon } from "@/components/icons"
import { cn } from "@/lib/utils"

/** Something is loading or being saved. Inside a button, next to its text,
 *  pass no label. */
export function Spinner({ label, className }: { label?: string; className?: string }) {
  return (
    <span role={label ? "status" : undefined} className="inline-flex">
      <ProgressActivityIcon className={cn("animate-spin", className)} />
      {label && <span className="sr-only">{label}</span>}
    </span>
  )
}

/** Fills the page while its code or its data arrives. */
export function PageSpinner() {
  return (
    <div className="flex min-h-[50svh] items-center justify-center text-primary">
      <Spinner label="Cargando" className="size-10" />
    </div>
  )
}
