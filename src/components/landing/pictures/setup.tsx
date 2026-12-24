import { AddIcon, RemoveIcon } from "@/components/icons"
import { PLAYERS } from "@/components/landing/sample-pozo"
import { Monogram } from "@/components/ui/monogram"

/** The first lines of the form that creates a pozo. */
export function SetupPicture() {
  return (
    <div className="space-y-4 text-base text-card-foreground">
      <div className="flex h-16 items-center rounded-[20px] bg-card pr-3 pl-4">
        <span className="flex-1">Canchas</span>
        <span className="flex size-10 items-center justify-center rounded-full bg-secondary text-secondary-foreground opacity-40">
          <RemoveIcon />
        </span>
        <span className="w-14 text-center text-lg font-medium">2</span>
        <span className="flex size-10 items-center justify-center rounded-full bg-secondary text-secondary-foreground">
          <AddIcon />
        </span>
      </div>
      <div className="space-y-0.5 overflow-hidden rounded-[20px]">
        {PLAYERS.slice(0, 5).map((name) => (
          <div key={name} className="flex h-16 items-center gap-4 bg-card px-4">
            <Monogram name={name} />
            {name}
          </div>
        ))}
      </div>
    </div>
  )
}
