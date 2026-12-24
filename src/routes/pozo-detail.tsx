import { Link, useParams } from "react-router"

import { TrophyIcon } from "@/components/icons"
import { LoadProblem } from "@/components/load-problem"
import { PageContainer } from "@/components/page-container"
import { PozoView } from "@/components/pozo/pozo-view"
import { usePozoSearch } from "@/components/pozo/use-pozo-search"
import { PageHeader } from "@/components/shell/page-header"
import { Button } from "@/components/ui/button"
import { EmptyState } from "@/components/ui/empty-state"
import { ListSkeleton } from "@/components/ui/list"
import { Skeleton } from "@/components/ui/skeleton"
import { usePozo } from "@/hooks/use-pozos"

export function PozoDetailPage() {
  const params = useParams<{ id: string }>()
  const id = params.id
  const { pozo, hydrated, unavailable, update } = usePozo(id)

  if (!hydrated) return <LoadingPozo />
  if (!pozo) return <MissingPozo unavailable={unavailable} />
  return <PozoView pozo={pozo} onUpdate={update} />
}

/**
 * The parts every pozo has, whatever its state: a big block and a list.
 * They wait a moment before showing up, because a pozo that is already on
 * the phone opens at once and shouldn't flash.
 */
function LoadingPozo() {
  const search = usePozoSearch()
  return (
    <PageContainer>
      <PageHeader
        title="Pozo"
        back="/pozos"
        search={search}
        subtitle={
          <span className="my-0.5 block h-3 w-40 animate-pulse rounded-full bg-muted sm:my-1" />
        }
      />
      <div className="animate-in space-y-6 delay-200 duration-200 fill-mode-both fade-in-0">
        <div className="flex h-44 flex-col justify-between rounded-[28px] bg-card p-6 sm:h-52">
          <Skeleton className="h-4 w-28 rounded-full" />
          <Skeleton className="h-12 w-44 rounded-2xl" />
          <Skeleton className="h-1 w-full rounded-full" />
        </div>
        <ListSkeleton rows={5} />
      </div>
    </PageContainer>
  )
}

function MissingPozo({ unavailable }: { unavailable: boolean }) {
  const search = usePozoSearch()
  return (
    <PageContainer>
      <PageHeader title="Pozo" back="/pozos" search={search} />
      {unavailable ? (
        <LoadProblem title="No pudimos cargar el pozo" />
      ) : (
        <EmptyState
          icon={TrophyIcon}
          title="No encontramos este pozo"
          action={
            <Button asChild>
              <Link to="/pozos">Ir a Pozos</Link>
            </Button>
          }
        >
          Puede que lo hayan eliminado o que no tengas acceso.
        </EmptyState>
      )}
    </PageContainer>
  )
}
