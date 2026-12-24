import * as React from "react"
import { Link, useSearchParams } from "react-router"

import { AddIcon, CreateNewFolderIcon, ErrorIcon, HistoryIcon, SearchIcon } from "@/components/icons"
import { PageContainer } from "@/components/page-container"
import { fillContent } from "@/components/pozo/content-scroller"
import { GroupList } from "@/components/pozo/group-list"
import { PozoList } from "@/components/pozo/pozo-list"
import { Fab } from "@/components/shell/fab"
import { PageHeader } from "@/components/shell/page-header"
import { Button } from "@/components/ui/button"
import { EmptyState } from "@/components/ui/empty-state"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { useTabSwipe } from "@/components/ui/use-tab-swipe"
import { useAuth } from "@/contexts/auth-context"
import { useLinkedUidsSync } from "@/hooks/use-linked-uids-sync"
import { useIsMobile } from "@/hooks/use-media-query"
import { usePozos } from "@/hooks/use-pozos"
import { useRememberedState } from "@/hooks/use-remembered-state"
import { normalizeName } from "@/lib/players"

type Tab = "pozos" | "grupos"
const TABS: Tab[] = ["pozos", "grupos"]

export function PozosPage() {
  const { pozos, hydrated, unavailable } = usePozos()
  const { isAdmin } = useAuth()
  // Organizers land here after login, which makes it the reliable moment to
  // repair pozos whose players linked their account after creation.
  useLinkedUidsSync(pozos)

  // In the URL, so that coming back from a group returns to the groups.
  const [params, setParams] = useSearchParams()
  const tab: Tab = params.get("ver") === "grupos" ? "grupos" : "pozos"
  function setTab(next: Tab) {
    setParams(next === "grupos" ? { ver: "grupos" } : {}, { replace: true })
  }
  const swipe = useTabSwipe({ value: tab, values: TABS, onChange: setTab })
  const [creatingGroup, setCreatingGroup] = React.useState(false)

  const isMobile = useIsMobile()
  const [search, setSearch] = useRememberedState("pozos-search", "")
  // The bar with the search isn't there on a phone. A list filtered by
  // something out of sight would look like pozos went missing.
  const query = isMobile ? "" : search.trim()
  const found = React.useMemo(() => {
    const wanted = normalizeName(query)
    return pozos.filter((p) => p.status !== "finished" && normalizeName(p.name).includes(wanted))
  }, [pozos, query])
  const noMatch = hydrated && query !== "" && found.length === 0

  return (
    <PageContainer className="sm:space-y-2">
      <PageHeader
        title="Pozos"
        brand
        search={{
          value: search,
          onChange: setSearch,
          placeholder: "Buscar pozos y grupos",
          wideOnly: true,
        }}
        // From `sm` up a new pozo comes from the side rail, but not a group.
        actions={
          isAdmin &&
          tab === "grupos" && (
            <Button className="hidden sm:inline-flex" onClick={() => setCreatingGroup(true)}>
              <CreateNewFolderIcon />
              Nuevo grupo
            </Button>
          )
        }
      />

      <Tabs
        value={tab}
        onValueChange={setTab}
        className="gap-4"
      >
        <TabsList>
          <TabsTrigger value="pozos">Pozos</TabsTrigger>
          <TabsTrigger value="grupos">Grupos</TabsTrigger>
        </TabsList>
        {/* The whole screen takes a swipe, also under a list of one: down to the
            bottom, over the room the shell leaves for the FAB. */}
        <div
          ref={isMobile ? fillContent : undefined}
          {...swipe}
          className="max-sm:-mb-[calc(1.5rem+var(--fab-space,0px))] max-sm:pb-[calc(1.5rem+var(--fab-space,0px))]"
        >
          <TabsContent value="pozos">
            <p role="status" className="sr-only">
              {query && hydrated && (found.length === 1 ? "1 pozo" : `${found.length} pozos`)}
            </p>
            {unavailable && pozos.length === 0 ? (
              <div role="status">
                <EmptyState icon={ErrorIcon} title="No pudimos cargar tus pozos">
                  Revisá la conexión y volvé a intentar.
                </EmptyState>
              </div>
            ) : noMatch ? (
              <NoMatch query={query} onClear={() => setSearch("")} />
            ) : (
              <PozoList pozos={query ? found : pozos} hydrated={hydrated} />
            )}
          </TabsContent>
          <TabsContent value="grupos">
            <GroupList
              pozos={pozos}
              pozosHydrated={hydrated}
              search={search}
              onSearchChange={setSearch}
              creating={creatingGroup}
              onCreatingChange={setCreatingGroup}
            />
          </TabsContent>
        </div>
      </Tabs>

      {isAdmin &&
        (tab === "pozos" ? (
          <Fab icon={AddIcon} label="Nuevo pozo" to="/pozos/nuevo" />
        ) : (
          <Fab
            icon={CreateNewFolderIcon}
            label="Nuevo grupo"
            onClick={() => setCreatingGroup(true)}
          />
        ))}
    </PageContainer>
  )
}

/** Finished pozos aren't on this page, and are most of what there is to find. */
function NoMatch({ query, onClear }: { query: string; onClear: () => void }) {
  return (
    <EmptyState
      icon={SearchIcon}
      title="Ningún pozo en juego coincide"
      action={
        <div className="flex flex-wrap justify-center gap-2">
          <Button variant="ghost" className="text-primary" onClick={onClear}>
            Borrar búsqueda
          </Button>
          <Button asChild variant="secondary">
            <Link to={`/historial?${new URLSearchParams({ q: query })}`}>
              <HistoryIcon />
              Buscar en el historial
            </Link>
          </Button>
        </div>
      }
    />
  )
}
