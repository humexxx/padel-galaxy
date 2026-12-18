import { Link } from "react-router"
import { ArrowRightIcon } from "lucide-react"

import { LogoMark } from "@/components/brand-logo"
import { InstallAppButton } from "@/components/install-app"

const NAV_LINKS = [
  { label: "Producto", href: "#features" },
  { label: "Cómo funciona", href: "#how" },
  { label: "Historial", href: "#stats" },
]

export function LandingNav() {
  return (
    <header className="sticky top-0 z-50 border-b border-zinc-200/80 bg-white/70 backdrop-blur-xl">
      <div className="mx-auto flex h-14 max-w-6xl items-center justify-between px-4 sm:px-6">
        <div className="flex items-center gap-8">
          <Link
            to="/"
            className="flex items-center gap-2 text-[15px] font-semibold tracking-tight text-zinc-900"
          >
            <LogoMark className="size-6" />
            Padel Galaxy
          </Link>
          <nav className="hidden items-center gap-6 md:flex">
            {NAV_LINKS.map((link) => (
              <a
                key={link.href}
                href={link.href}
                className="text-sm text-zinc-500 transition-colors hover:text-zinc-900"
              >
                {link.label}
              </a>
            ))}
          </nav>
        </div>
        <div className="flex items-center gap-1.5">
          <InstallAppButton className="h-10 rounded-full text-[13px] text-zinc-500 hover:bg-zinc-100 hover:text-zinc-900 sm:h-8" />
          <Link
            to="/login"
            className="inline-flex h-10 items-center justify-center gap-1 rounded-full bg-[#0b57d0] px-5 text-[13px] font-medium text-white transition hover:bg-[#0a4fbd] sm:h-8"
          >
            Ingresar
            <ArrowRightIcon className="!size-3" />
          </Link>
        </div>
      </div>
    </header>
  )
}
