import { Link } from "react-router"

import { BrandLogo } from "@/components/brand-logo"
import { InstallAppButton } from "@/components/install-app"
import { Button } from "@/components/ui/button"

const SECTIONS = [
  { label: "Cómo funciona", href: "#how" },
  { label: "Funciones", href: "#features" },
  { label: "Historial", href: "#stats" },
  { label: "Clases", href: "#classes" },
]

export function LandingNav() {
  return (
    <header className="flex min-h-16 flex-wrap items-center gap-2 lg:min-h-20">
      <Link
        to="/"
        className="flex min-h-12 shrink-0 items-center rounded-lg outline-none focus-visible:ring-2 focus-visible:ring-ring"
      >
        <BrandLogo />
      </Link>
      <nav aria-label="Secciones" className="ml-2 hidden lg:block xl:ml-6">
        <ul className="flex">
          {SECTIONS.map(({ label, href }) => (
            <li key={href}>
              <Button asChild variant="ghost" className="px-3 text-muted-foreground xl:px-4">
                <a href={href}>{label}</a>
              </Button>
            </li>
          ))}
        </ul>
      </nav>
      <div className="ml-auto flex items-center gap-2">
        <InstallAppButton className="max-[22.4rem]:hidden" />
        <Button asChild variant="outline">
          <Link to="/login">Ingresar</Link>
        </Button>
        <Button asChild className="hidden sm:inline-flex">
          <Link to="/login?mode=signup">Crear cuenta</Link>
        </Button>
      </div>
    </header>
  )
}
