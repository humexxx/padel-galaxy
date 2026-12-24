import * as React from "react"
import { isRouteErrorResponse, Link, useRouteError } from "react-router"

import { BrandLogo } from "@/components/brand-logo"
import {
  ErrorIcon,
  ExploreIcon,
  RefreshIcon,
  WifiOffIcon,
  type IconComponent,
} from "@/components/icons"
import { PageContainer } from "@/components/page-container"
import { PageHeader } from "@/components/shell/page-header"
import { useShell } from "@/components/shell/shell-context"
import { Button } from "@/components/ui/button"
import { Cookie, EmptyState } from "@/components/ui/empty-state"
import { isStaleChunkError, reloadOnceForStaleChunk } from "@/lib/reload-once"

type Message = { icon: IconComponent; title: string; text: string }

type FullScreenProps = Message & {
  action: React.ReactNode
  /** It turned up in the place of what the user asked for: say it aloud. */
  alert?: boolean
}

/** A message that has the screen to itself, with no page or shell around it. */
export function FullScreenMessage({
  icon: Icon,
  title,
  text,
  action,
  alert = false,
}: FullScreenProps) {
  React.useEffect(() => {
    document.title = `${title} · Padel Galaxy`
    return () => {
      document.title = "Padel Galaxy"
    }
  }, [title])

  return (
    <div className="flex min-h-svh flex-col bg-background pr-[env(safe-area-inset-right)] pl-[env(safe-area-inset-left)]">
      <header className="flex h-16 shrink-0 items-center px-4 sm:px-5">
        <Link
          to="/"
          className="flex min-h-12 items-center rounded-lg outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          <BrandLogo />
        </Link>
      </header>
      <main className="flex flex-1 flex-col items-center justify-center px-6 pt-4 pb-20 text-center">
        <Cookie>
          <Icon />
        </Cookie>
        <div role={alert ? "alert" : undefined} className="mt-6">
          <h1 className="max-w-md text-[1.75rem] leading-9 text-balance">{title}</h1>
          <p className="mx-auto mt-2 max-w-sm text-base text-balance text-muted-foreground">
            {text}
          </p>
        </div>
        <div className="mt-8">{action}</div>
      </main>
    </div>
  )
}

function messageFor(error: unknown, offline: boolean): Message {
  if (offline) {
    return {
      icon: WifiOffIcon,
      title: "Sin conexión",
      text: "Esta página se abre sola apenas vuelva la señal.",
    }
  }
  if (isStaleChunkError(error)) {
    return {
      icon: RefreshIcon,
      title: "Hay una versión nueva de la app",
      text: "Recargá para usarla. Si no alcanza, revisá tu conexión.",
    }
  }
  if (isRouteErrorResponse(error) && error.status === 404) {
    return {
      icon: ExploreIcon,
      title: "No encontramos esta página",
      text: "Puede que el link esté incompleto o que ya no exista.",
    }
  }
  return {
    icon: ErrorIcon,
    title: "Algo salió mal",
    text: "Probá recargar. Si sigue pasando, volvé a Pozos.",
  }
}

/**
 * What the user sees instead of React Router's default (English, stack
 * trace) error page. A missing chunk from a previous deploy reloads once
 * on its own; anything else offers a reload and a way home. Inside the
 * shell it takes the place of the page and leaves the navigation at hand.
 */
export function RouteError() {
  const error = useRouteError()
  const inShell = useShell() !== null
  const stale = isStaleChunkError(error)
  // Without signal, the code of a page never opened before can't arrive,
  // and it fails with the same error as a chunk that no longer exists.
  const offline = stale && !navigator.onLine

  React.useEffect(() => {
    if (stale && !offline && reloadOnceForStaleChunk()) return
    console.error("Route error:", error)
  }, [error, stale, offline])

  React.useEffect(() => {
    if (!offline) return
    const reload = () => window.location.reload()
    window.addEventListener("online", reload)
    return () => window.removeEventListener("online", reload)
  }, [offline])

  const message = messageFor(error, offline)
  const action = (
    <div className="flex flex-wrap justify-center gap-2">
      <Button asChild variant="ghost" className="text-primary">
        <Link to="/pozos">Ir a Pozos</Link>
      </Button>
      <Button onClick={() => window.location.reload()}>
        <RefreshIcon />
        Recargar
      </Button>
    </div>
  )

  if (!inShell) return <FullScreenMessage {...message} action={action} alert />
  return (
    <PageContainer>
      <PageHeader title="No se pudo abrir" back="/pozos" />
      <div role="alert">
        <EmptyState icon={message.icon} title={message.title} action={action}>
          {message.text}
        </EmptyState>
      </div>
    </PageContainer>
  )
}
