import * as React from "react"
import { Link, useNavigate } from "react-router"
import {
  DownloadIcon,
  LogOutIcon,
  MonitorIcon,
  MoonIcon,
  SettingsIcon,
  SunIcon,
} from "lucide-react"
import { useTheme } from "next-themes"
import { toast } from "sonner"

import { BrandLogo } from "@/components/brand-logo"
import { InstallAppButton, InstallInstructions } from "@/components/install-app"
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
import { Button } from "@/components/ui/button"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { useAuth } from "@/contexts/auth-context"
import { useInstallMenuEntry } from "@/hooks/use-install-action"
import { versionDetail, versionLabel } from "@/lib/version"

function initialsFrom(name: string): string {
  return (
    name
      .split(/[ @.]/)
      .filter(Boolean)
      .slice(0, 2)
      .map((p) => p[0]?.toUpperCase())
      .join("") || "P"
  )
}

/**
 * Top app bar: brand and account. The destinations live in the bottom
 * navigation bar on phones and in the side rail from `sm` up.
 */
export function SiteHeader() {
  return (
    <header className="sticky top-0 z-40 bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/80">
      <div className="flex h-16 items-center gap-2 pr-2 pl-4 sm:pr-4 sm:pl-6">
        <Link
          to="/pozos"
          className="flex items-center gap-2 rounded-full transition-opacity outline-none hover:opacity-80 focus-visible:ring-2 focus-visible:ring-ring"
          aria-label="Ir a Pozos"
        >
          <BrandLogo />
        </Link>
        <div className="ml-auto flex items-center gap-1">
          <InstallAppButton className="hidden sm:inline-flex" />
          <UserMenu />
        </div>
      </div>
    </header>
  )
}

function UserMenu() {
  const navigate = useNavigate()
  const { user, signOut } = useAuth()
  const { setTheme, theme } = useTheme()

  // Compute the display name even when user is null so the useMemo below
  // runs unconditionally (Rules of Hooks — never bail out before a hook).
  const name = user?.displayName || user?.email?.split("@")[0] || "Cuenta"
  const initials = React.useMemo(() => initialsFrom(name), [name])
  // Permanent home for the install action. On phones the header button is
  // hidden and the banner can be dismissed for good, so without this entry
  // there'd be no way back to installing.
  const install = useInstallMenuEntry()

  if (!user) return null

  const email = user.email ?? ""
  const photoURL = user.photoURL ?? ""

  async function handleLogout() {
    try {
      await signOut()
      navigate("/login", { replace: true })
    } catch {
      toast.error("No se pudo cerrar sesión")
    }
  }

  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        render={
          <Button
            variant="ghost"
            className="size-12 p-0 sm:size-10"
            aria-label="Abrir menú de usuario"
          >
            <Avatar className="size-8">
              <AvatarImage src={photoURL} alt={name} />
              <AvatarFallback className="bg-primary text-xs font-medium text-primary-foreground">
                {initials}
              </AvatarFallback>
            </Avatar>
          </Button>
        }
      />
      <DropdownMenuContent align="end" sideOffset={8} className="min-w-64">
        {/* Account header is purely visual — not a Menu.GroupLabel, because
            base-nova's GroupLabel must live inside a Menu.Group. A plain
            div is the right primitive for a non-interactive heading row. */}
        <div className="flex items-center gap-3 px-4 py-2 text-left text-sm">
          <Avatar className="size-10">
            <AvatarImage src={photoURL} alt={name} />
            <AvatarFallback>{initials}</AvatarFallback>
          </Avatar>
          <div className="grid flex-1 leading-tight">
            <span className="truncate font-medium">{name}</span>
            <span className="truncate text-xs text-muted-foreground">{email}</span>
          </div>
        </div>
        <DropdownMenuSeparator />
        <DropdownMenuGroup>
          <DropdownMenuItem render={<Link to="/settings" />}>
            <SettingsIcon className="size-4" />
            Configuración
          </DropdownMenuItem>
          {install.available && (
            <DropdownMenuItem onClick={install.trigger}>
              <DownloadIcon className="size-4" />
              Instalar app
            </DropdownMenuItem>
          )}
        </DropdownMenuGroup>
        <DropdownMenuSeparator />
        <DropdownMenuGroup>
          <DropdownMenuLabel className="text-xs text-muted-foreground">
            Tema
          </DropdownMenuLabel>
          <DropdownMenuItem onClick={() => setTheme("light")}>
            <SunIcon className="size-4" />
            Claro
            {theme === "light" && <span className="ml-auto text-xs">✓</span>}
          </DropdownMenuItem>
          <DropdownMenuItem onClick={() => setTheme("dark")}>
            <MoonIcon className="size-4" />
            Oscuro
            {theme === "dark" && <span className="ml-auto text-xs">✓</span>}
          </DropdownMenuItem>
          <DropdownMenuItem onClick={() => setTheme("system")}>
            <MonitorIcon className="size-4" />
            Sistema
            {theme === "system" && <span className="ml-auto text-xs">✓</span>}
          </DropdownMenuItem>
        </DropdownMenuGroup>
        <DropdownMenuSeparator />
        <DropdownMenuItem onClick={handleLogout}>
          <LogOutIcon className="size-4" />
          Cerrar sesión
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        {/* Not a menu item: it's a label, nothing happens when you click it.
            Lives here so "which build am I on?" is answerable from any page
            without digging into settings. */}
        <p
          className="px-2 py-1.5 text-center font-mono text-[10px] text-muted-foreground"
          title={versionDetail()}
        >
          {versionLabel}
        </p>
      </DropdownMenuContent>
      <InstallInstructions
        state={install.state}
        open={install.showIosHelp}
        onOpenChange={install.setShowIosHelp}
      />
    </DropdownMenu>
  )
}
