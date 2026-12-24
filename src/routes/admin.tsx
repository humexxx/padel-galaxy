import * as React from "react"

import { AdminsSection } from "@/components/admin/admins-section"
import { InviteAdminDialog } from "@/components/admin/invite-admin-dialog"
import { InvitesSection } from "@/components/admin/invites-section"
import { findPeople } from "@/components/admin/people"
import { Email } from "@/components/admin/person-row"
import { SignupsSection } from "@/components/admin/signups-section"
import { UsersSection } from "@/components/admin/users-section"
import { PersonAddIcon, SearchIcon } from "@/components/icons"
import { PageContainer } from "@/components/page-container"
import { Fab } from "@/components/shell/fab"
import { PageHeader } from "@/components/shell/page-header"
import { Button } from "@/components/ui/button"
import { EmptyState } from "@/components/ui/empty-state"
import { useAdminInvites } from "@/hooks/use-admin-invites"
import { useAdmins } from "@/hooks/use-admins"
import { useClienteUsers } from "@/hooks/use-cliente-users"
import { looksLikeEmail } from "@/lib/email"
import { cn } from "@/lib/utils"

/** Who can do what: the people who run the app, and everyone else in it. */
export function AdminPage() {
  const { admins, hydrated: adminsHydrated } = useAdmins()
  const { invites, hydrated: invitesHydrated } = useAdminInvites()
  const { clientes: users, hydrated: usersHydrated } = useClienteUsers()

  const [search, setSearch] = React.useState("")
  const [inviting, setInviting] = React.useState(false)
  const [email, setEmail] = React.useState("")

  const found = React.useMemo(
    () => findPeople({ admins, invites, users }, search),
    [admins, invites, users, search],
  )
  const total = found.admins.length + found.invites.length + found.users.length
  const searched = search.trim()
  const searching = searched !== ""
  const loadingAdmins = !adminsHydrated || !invitesHydrated
  const loading = loadingAdmins || !usersHydrated
  const nobody = searching && !loading && total === 0
  // Looking for an address that isn't here is one step from inviting it.
  const stranger = nobody && looksLikeEmail(searched)

  function openInvite() {
    if (stranger) setEmail(searched)
    setInviting(true)
  }

  return (
    <PageContainer>
      <PageHeader
        title="Admin"
        search={{ value: search, onChange: setSearch, placeholder: "Buscar personas" }}
        actions={
          <Button className="hidden sm:inline-flex" onClick={openInvite}>
            <PersonAddIcon />
            Invitar administrador
          </Button>
        }
      />
      <Fab icon={PersonAddIcon} label="Invitar administrador" onClick={openInvite} />

      <p role="status" className="sr-only">
        {searching && !loading && (total === 1 ? "1 resultado" : `${total} resultados`)}
      </p>

      {nobody ? (
        <EmptyState
          icon={SearchIcon}
          title="Nadie coincide"
          action={
            stranger ? (
              <Button variant="secondary" onClick={openInvite}>
                Invitar administrador
              </Button>
            ) : (
              <Button variant="secondary" onClick={() => setSearch("")}>
                Borrar búsqueda
              </Button>
            )
          }
        >
          {stranger && (
            <>
              <Email>{searched}</Email> no tiene cuenta ni invitación.
            </>
          )}
        </EmptyState>
      ) : (
        <div
          className={cn(
            "grid grid-cols-1 gap-6",
            // Results read from the top left, whichever list they are in.
            searching ? "lg:w-[calc(50%-0.75rem)]" : "lg:grid-cols-2 lg:items-start",
          )}
        >
          <div className="space-y-6 empty:hidden">
            <AdminsSection admins={found.admins} loading={loadingAdmins} filtered={searching} />
            <InvitesSection invites={found.invites} accounts={users} />
            {!searching && <SignupsSection />}
          </div>
          <UsersSection users={found.users} loading={!usersHydrated} filtered={searching} />
        </div>
      )}

      <InviteAdminDialog
        open={inviting}
        onOpenChange={setInviting}
        email={email}
        onEmailChange={setEmail}
      />
    </PageContainer>
  )
}
