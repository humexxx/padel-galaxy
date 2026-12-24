import * as React from "react"
import { Link } from "react-router"

import {
  DeleteIcon,
  GroupIcon,
  HistoryIcon,
  MoreVertIcon,
  RepeatIcon,
  TimerIcon,
  TrophyIcon,
} from "@/components/icons"
import { DeletePozoDialog } from "@/components/pozo/delete-pozo-dialog"
import { PozoCard } from "@/components/pozo/pozo-card"
import { pozoClock, roundLabel, wasLeftOpen } from "@/components/pozo/pozo-list-status"
import { Button } from "@/components/ui/button"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { EmptyState } from "@/components/ui/empty-state"
import { List, ListRow, ListSection } from "@/components/ui/list"
import { Skeleton } from "@/components/ui/skeleton"
import { useAuth } from "@/contexts/auth-context"
import { useCanDeletePozo } from "@/hooks/use-can-delete-pozo"
import { useNow } from "@/hooks/use-now"
import { FORMAT_LABELS, formatOf } from "@/lib/pozo/format"
import type { Pozo } from "@/lib/pozo/types"
import { formatRelative } from "@/lib/time"

type Props = {
  pozos: Pozo[]
  hydrated: boolean
}

/** One pozo on court gets the whole width, several share it. */
const CARDS = "grid grid-cols-[repeat(auto-fit,minmax(min(18rem,100%),1fr))] gap-2 sm:gap-3"

/** Every pozo that isn't finished: first the ones on court, then the rest. */
export function PozoList({ pozos, hydrated }: Props) {
  const { user, isAdmin } = useAuth()
  const canDelete = useCanDeletePozo()
  const [toDelete, setToDelete] = React.useState<Pozo | null>(null)

  if (!hydrated) return <PozoListSkeleton />

  const active = pozos.filter((p) => p.status !== "finished")
  const drafts = active.filter((p) => p.status === "draft")
  const started = active.filter((p) => p.status !== "draft")
  if (active.length === 0) return <NoPozos canCreate={isAdmin} />

  const menuFor = (pozo: Pozo) =>
    canDelete(pozo) && <PozoMenu pozo={pozo} onDelete={() => setToDelete(pozo)} />

  return (
    <div className="space-y-6">
      {started.length > 0 && (
        <StartedPozos
          pozos={started}
          canEdit={(p) => isAdmin || p.ownerId === user?.uid}
          menuFor={menuFor}
        />
      )}
      {drafts.length > 0 && (
        <ListSection title="Sin empezar">
          <List>
            {drafts.map((p) => (
              <DraftRow key={p.id} pozo={p} action={menuFor(p)} />
            ))}
          </List>
        </ListSection>
      )}
      <DeletePozoDialog pozo={toDelete} onClose={() => setToDelete(null)} />
    </div>
  )
}

/** On its own so that a page with nothing on court has no clock running. */
function StartedPozos({
  pozos,
  canEdit,
  menuFor,
}: {
  pozos: Pozo[]
  canEdit: (pozo: Pozo) => boolean
  menuFor: (pozo: Pozo) => React.ReactNode
}) {
  const now = useNow(60_000)
  const leftOpen = pozos.filter((p) => wasLeftOpen(p, now))
  const live = pozos.filter((p) => !leftOpen.includes(p))

  return (
    <>
      {live.length > 0 && (
        <section aria-labelledby="pozos-en-juego">
          <h2 id="pozos-en-juego" className="sr-only">
            En juego
          </h2>
          <ul className={CARDS}>
            {live.map((p) => (
              <li key={p.id}>
                <PozoCard pozo={p} canEdit={canEdit(p)} />
              </li>
            ))}
          </ul>
        </section>
      )}
      {leftOpen.length > 0 && (
        <ListSection title="Sin terminar">
          <List>
            {leftOpen.map((p) => {
              const where = p.status === "warmup" ? "Calentamiento" : roundLabel(p)
              return (
                <ListRow
                  key={p.id}
                  to={`/pozos/${p.id}`}
                  leading={<TimerIcon />}
                  title={p.name}
                  supporting={`${where} · ${formatRelative(pozoClock(p).endsAt, now)}`}
                  action={menuFor(p)}
                />
              )
            })}
          </List>
        </ListSection>
      )}
    </>
  )
}

function DraftRow({ pozo, action }: { pozo: Pozo; action: React.ReactNode }) {
  const format = formatOf(pozo.config)
  const { courts } = pozo.config
  return (
    <ListRow
      to={`/pozos/${pozo.id}`}
      leading={format === "parejas" ? <GroupIcon /> : <RepeatIcon />}
      title={pozo.name}
      supporting={
        <>
          <span className="block">
            {FORMAT_LABELS[format]} · {pozo.players.length} jugadores
          </span>
          <span className="block">
            {courts} {courts === 1 ? "cancha" : "canchas"} · creado {formatRelative(pozo.createdAt)}
          </span>
        </>
      }
      action={action}
    />
  )
}

function PozoMenu({ pozo, onDelete }: { pozo: Pozo; onDelete: () => void }) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        render={<Button variant="ghost" size="icon" aria-label={`Más opciones de ${pozo.name}`} />}
      >
        <MoreVertIcon />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-52">
        <DropdownMenuItem variant="destructive" onClick={onDelete}>
          <DeleteIcon />
          Eliminar pozo
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}

function NoPozos({ canCreate }: { canCreate: boolean }) {
  return (
    <EmptyState
      icon={TrophyIcon}
      title={canCreate ? "No hay pozos en juego" : "No estás en ningún pozo"}
      action={
        <Button asChild variant="secondary">
          <Link to="/historial">
            <HistoryIcon />
            Ver historial
          </Link>
        </Button>
      }
    >
      {canCreate
        ? "Armá uno y seguilo desde acá. Los que terminan quedan en el historial."
        : "Cuando un organizador te sume a uno, lo vas a ver acá. Los que ya jugaste están en el historial."}
    </EmptyState>
  )
}

function PozoListSkeleton() {
  return (
    <div role="status" aria-busy="true" aria-label="Cargando pozos" className={CARDS}>
      <div className="rounded-[28px] bg-card p-5">
        <Skeleton className="h-6 w-1/2" />
        <Skeleton className="mt-2 h-4 w-2/5" />
        <Skeleton className="mt-5 h-12 w-40 rounded-xl" />
        <Skeleton className="mt-5 h-1" />
      </div>
    </div>
  )
}
