import { Link, Navigate, Outlet, useLocation, useSearchParams } from "react-router"

import { LockIcon } from "@/components/icons"
import { PageContainer } from "@/components/page-container"
import { PageHeader } from "@/components/shell/page-header"
import { Splash } from "@/components/splash"
import { Button } from "@/components/ui/button"
import { EmptyState } from "@/components/ui/empty-state"
import { PageSpinner } from "@/components/ui/spinner"
import { useAuth } from "@/contexts/auth-context"
import { safeNextPath } from "@/lib/utils"

/** Fades in late: most waits are over before a spinner is worth showing. */
export function RouteSpinner() {
  return (
    <div className="animate-in fade-in-0 delay-200 duration-200 fill-mode-both">
      <PageSpinner />
    </div>
  )
}

export function RequireAuth() {
  const { user, loading } = useAuth()
  const location = useLocation()

  if (loading) return <Splash />
  if (!user) {
    const next = location.pathname + location.search
    return <Navigate to={`/login?next=${encodeURIComponent(next)}`} replace />
  }
  return <Outlet />
}

function Restricted({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <PageContainer>
      <PageHeader title="Acceso restringido" back="/pozos" />
      <EmptyState
        icon={LockIcon}
        title={title}
        action={
          <Button asChild>
            <Link to="/pozos">Ir a Pozos</Link>
          </Button>
        }
      >
        {children}
      </EmptyState>
    </PageContainer>
  )
}

/** Admin OR superadmin. Clientes get the "restricted" view instead. */
export function RequireAdmin() {
  const { user, isAdmin, loading, roleLoading } = useAuth()

  if (loading || roleLoading) return <RouteSpinner />
  if (!user) return <Navigate to="/login" replace />
  if (!isAdmin) {
    return (
      <Restricted title="Esta sección es para los organizadores">
        Si necesitás permisos, pedíselos a quien administra el grupo.
      </Restricted>
    )
  }
  return <Outlet />
}

/** Only the top tier: /admin and anything that manages other admins. */
export function RequireSuperAdmin() {
  const { user, isSuperAdmin, loading, roleLoading } = useAuth()

  if (loading || roleLoading) return <RouteSpinner />
  if (!user) return <Navigate to="/login" replace />
  if (!isSuperAdmin) {
    return (
      <Restricted title="Esta sección es solo para superadmin">
        Si necesitás acceso, pedíselo a quien tenga la cuenta principal.
      </Restricted>
    )
  }
  return <Outlet />
}

export function RedirectIfAuthed({ children }: { children: React.ReactNode }) {
  const { user, loading } = useAuth()
  const [searchParams] = useSearchParams()
  if (loading) return <Splash />
  // Honor ?next= here too: signing in flips `user` before the login form's
  // own navigate runs, and this redirect would otherwise win the race.
  if (user) {
    return <Navigate to={safeNextPath(searchParams.get("next")) ?? "/pozos"} replace />
  }
  return <>{children}</>
}
