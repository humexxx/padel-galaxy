import { StrictMode } from "react"
import { createRoot } from "react-dom/client"
import { RouterProvider } from "react-router"

import { ThemeProvider } from "@/components/theme-provider"
import { AuthProvider } from "@/contexts/auth-context"
import { Toaster } from "@/components/ui/sonner"
import { initPwa } from "@/lib/pwa"
import { isLoadingEarly, reloadOnceForStaleChunk } from "@/lib/reload-once"
import { exposeBuildStamp } from "@/lib/version"
import { router } from "@/router"
import { stylesReady } from "@/styles-ready"

import "./index.css"

// Before render: Chrome fires `beforeinstallprompt` once, and early.
initPwa()
exposeBuildStamp()

// A chunk preload that 404s after a deploy: fetch the new build instead of
// surfacing an error. The route error screen covers the non-preload path.
// Without signal it fails the same way, and reloading would only lose the app.
window.addEventListener("vite:preloadError", (event) => {
  if (isLoadingEarly()) return
  if (navigator.onLine && reloadOnceForStaleChunk()) event.preventDefault()
})

void stylesReady().then(() => {
  createRoot(document.getElementById("root")!).render(
    <StrictMode>
      <ThemeProvider attribute="class" defaultTheme="system" enableSystem disableTransitionOnChange>
        <AuthProvider>
          <RouterProvider router={router} />
          <Toaster />
        </AuthProvider>
      </ThemeProvider>
    </StrictMode>,
  )
})
