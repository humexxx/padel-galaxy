import { ErrorIcon, WifiOffIcon } from "@/components/icons"
import { EmptyState } from "@/components/ui/empty-state"

/** In the place of something that may exist but couldn't be read. */
export function LoadProblem({ title }: { title: string }) {
  return (
    <div role="status">
      <EmptyState icon={ErrorIcon} title={title}>
        Revisá la conexión. Cuando vuelva la señal, aparece solo.
      </EmptyState>
    </div>
  )
}

/** Over totals made with what the phone had at hand. */
export function IncompleteNote() {
  return (
    <p
      role="status"
      className="mb-4 flex items-start gap-3 rounded-2xl bg-muted px-4 py-3 text-sm text-muted-foreground [&>svg]:size-5 [&>svg]:shrink-0"
    >
      <WifiOffIcon />
      Sin conexión: pueden faltar pozos en estos números.
    </p>
  )
}
