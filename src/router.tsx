import * as React from "react"
import { createBrowserRouter } from "react-router"

import { RouteError } from "@/components/route-error"
import {
  RedirectIfAuthed,
  RequireAdmin,
  RequireAuth,
  RequireSuperAdmin,
  RouteSpinner,
} from "@/components/route-guards"
import { Splash } from "@/components/splash"
// The app shell is the frame of every signed-in page. It stays out of the
// lazy ones: its bars paint at once, while the page's own code is in flight.
import { AppLayout } from "@/routes/app-layout"
import { loadEarly } from "@/lib/reload-once"

const loaders = new Map<React.ReactNode, () => Promise<unknown>>()

/**
 * A page whose code loads when its route opens. Not with React.lazy: once a
 * Suspense fallback is up, React keeps it for at least 300 ms, and the code
 * is usually much closer than that, in the service worker's cache. Nor with
 * the router's `lazy`: it holds the navigation until the code arrives, and
 * the tap would look ignored.
 *
 * Splits chosen for max bundle impact:
 *   - LandingPage: only unauth users see it, no need to ship to authenticated.
 *   - /admin: superadmin-only, keeps the invites and the role changes out of
 *     the main bundle for everyone else.
 *   - /jugadores/:id + /pozos/grupos/:id: charts and statistics nobody needs
 *     until they actually open a detail page.
 *   - /pozos/nuevo: heavy form with player search + algorithm preview.
 *   - /clases: admin-only agenda, with its calendar and its form.
 *   - /settings: low-traffic, easy win.
 */
function lazyPage<Name extends string>(
  load: () => Promise<Record<Name, React.ComponentType> | undefined>,
  name: Name,
  fallback = <RouteSpinner />,
) {
  let loaded: React.ComponentType | null = null

  function LazyPage() {
    const [Page, setPage] = React.useState(() => loaded)
    const [error, setError] = React.useState<unknown>(null)

    // Before the paint: with the code at hand, the fallback isn't even seen.
    React.useLayoutEffect(() => {
      if (loaded) return
      load().then((module) => {
        // Nothing arrives when the chunk belongs to a previous deploy and
        // main.tsx is already reloading: the spinner is right until then.
        if (!module) return
        loaded = module[name]
        setPage(() => loaded)
      }, setError)
    }, [])

    if (error) throw error
    return Page ? <Page /> : fallback
  }

  const page = <LazyPage />
  loaders.set(page, load)
  return page
}

const landing = lazyPage(() => import("@/routes/landing"), "LandingPage", <Splash />)
const login = lazyPage(() => import("@/routes/login"), "LoginPage", <Splash />)
const notFound = lazyPage(() => import("@/routes/not-found"), "NotFoundPage", <Splash />)
const pozos = lazyPage(() => import("@/routes/pozos"), "PozosPage")
const nuevoPozo = lazyPage(() => import("@/routes/pozo-nuevo"), "NuevoPozoPage")
const pozoDetail = lazyPage(() => import("@/routes/pozo-detail"), "PozoDetailPage")
const historial = lazyPage(() => import("@/routes/historial"), "HistorialPage")
const jugadores = lazyPage(() => import("@/routes/jugadores"), "JugadoresPage")
const jugadorDetalle = lazyPage(() => import("@/routes/jugador-detalle"), "JugadorDetallePage")
const grupoDetalle = lazyPage(() => import("@/routes/grupo-detalle"), "GrupoDetallePage")
const settings = lazyPage(() => import("@/routes/settings"), "SettingsPage")
const clases = lazyPage(() => import("@/routes/clases"), "ClasesPage")
const admin = lazyPage(() => import("@/routes/admin"), "AdminPage")

export const router = createBrowserRouter([
  {
    path: "/",
    element: <RedirectIfAuthed>{landing}</RedirectIfAuthed>,
    errorElement: <RouteError />,
  },
  {
    path: "/login",
    element: <RedirectIfAuthed>{login}</RedirectIfAuthed>,
    errorElement: <RouteError />,
  },
  {
    element: <RequireAuth />,
    errorElement: <RouteError />,
    children: [
      {
        // One layout route for every signed-in page, with the guards inside.
        // Under a layout route each, going from Historial to Clases took the
        // whole shell down and built it again.
        element: <AppLayout />,
        children: [
          {
            // A page that breaks doesn't take the navigation with it.
            errorElement: <RouteError />,
            children: [
              { path: "/pozos", element: pozos },
              { path: "/pozos/:id", element: pozoDetail },
              // /jugadores/:id stays accessible to any auth user — the rule
              // gates per-record (owner / linked cliente / admin / pre-claim
              // invitee). The roster LIST below is admin-only because it's
              // the organizer's tool, not relevant for clientes.
              { path: "/jugadores/:id", element: jugadorDetalle },
              { path: "/pozos/grupos/:id", element: grupoDetalle },
              // Legacy /grupos/:id route kept as a redirect target (not exposed).
              { path: "/grupos/:id", element: grupoDetalle },
              { path: "/historial", element: historial },
              { path: "/settings", element: settings },
              {
                element: <RequireAdmin />,
                children: [
                  { path: "/pozos/nuevo", element: nuevoPozo },
                  // The class agenda is the coach's own tool — clientes have
                  // no view into it, so it lives behind the admin guard.
                  { path: "/clases", element: clases },
                  // Roster list is an organizer tool. Clientes get "Jugador"
                  // in the navigation instead, deep-linking to their own
                  // /jugadores/:id detail.
                  { path: "/jugadores", element: jugadores },
                ],
              },
              {
                element: <RequireSuperAdmin />,
                children: [{ path: "/admin", element: admin }],
              },
            ],
          },
        ],
      },
    ],
  },
  { path: "*", element: notFound, errorElement: <RouteError /> },
])

// The page of this address, before knowing who is signed in: that takes a trip
// to the server, and the code can travel meanwhile. If it fails, the page
// itself asks again and shows the error.
for (const { route } of router.state.matches) {
  const load = loaders.get(route.element)
  if (load) loadEarly(load)
}
