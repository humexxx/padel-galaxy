import * as React from "react"
import { Radio } from "@base-ui/react/radio"
import { RadioGroup } from "@base-ui/react/radio-group"
import { Link, useNavigate } from "react-router"
import { useTheme } from "next-themes"
import { toast } from "sonner"

import { InstallInstructions } from "@/components/install-app"
import {
  BrightnessAutoIcon,
  CloseIcon,
  DarkModeIcon,
  InstallMobileIcon,
  LightModeIcon,
  LogoutIcon,
  type IconComponent,
} from "@/components/icons"
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
import { Button } from "@/components/ui/button"
import { List, ListRow } from "@/components/ui/list"
import { Popover, PopoverContent, PopoverTitle, PopoverTrigger } from "@/components/ui/popover"
import { useAuth } from "@/contexts/auth-context"
import { useInstallMenuEntry } from "@/hooks/use-install-action"
import { cn, initialsFrom } from "@/lib/utils"
import { versionDetail, versionLabel } from "@/lib/version"

const THEMES: { value: string; label: string; icon: IconComponent }[] = [
  { value: "light", label: "Claro", icon: LightModeIcon },
  { value: "dark", label: "Oscuro", icon: DarkModeIcon },
  { value: "system", label: "Automático", icon: BrightnessAutoIcon },
]

/** The avatar in the app bar and the account card it opens. */
export function AccountMenu({ className }: { className?: string }) {
  const navigate = useNavigate()
  const { user, signOut } = useAuth()
  const { setTheme, theme = "system" } = useTheme()
  const [open, setOpen] = React.useState(false)
  // Permanent home for the install action: the banner can be dismissed for
  // good, and without this entry there'd be no way back to installing.
  const install = useInstallMenuEntry()

  if (!user) return null

  const name = user.displayName || user.email?.split("@")[0] || "Cuenta"
  const photo = user.photoURL ?? ""
  const initials = initialsFrom(name)

  async function handleSignOut() {
    setOpen(false)
    try {
      await signOut()
      navigate("/login", { replace: true })
    } catch {
      toast.error("No se pudo cerrar sesión")
    }
  }

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger
        render={
          <Button
            variant="ghost"
            className={cn("size-12 p-0", className)}
            aria-label="Abrir menú de usuario"
            data-tooltip="Cuenta"
          >
            <Avatar className="size-8">
              <AvatarImage src={photo} alt="" />
              <AvatarFallback className="bg-primary text-xs font-medium text-primary-foreground">
                {initials}
              </AvatarFallback>
            </Avatar>
          </Button>
        }
      />
      <PopoverContent
        align="end"
        sideOffset={4}
        className="w-[min(24rem,calc(100vw-1rem))] gap-0 rounded-[28px] bg-muted p-3"
      >
        <div className="flex h-10 items-center justify-center px-10 text-center text-sm font-medium">
          <span className="truncate">{user.email}</span>
        </div>
        <Button
          variant="ghost"
          size="icon-sm"
          aria-label="Cerrar"
          className="absolute top-3 right-3"
          onClick={() => setOpen(false)}
        >
          <CloseIcon />
        </Button>

        <div className="flex flex-col items-center gap-3 pt-3 pb-5 text-center">
          <Avatar className="size-20">
            <AvatarImage src={photo} alt="" />
            <AvatarFallback className="bg-primary text-3xl font-normal text-primary-foreground">
              {initials}
            </AvatarFallback>
          </Avatar>
          <PopoverTitle className="max-w-full truncate px-4 text-[1.375rem] leading-7 font-normal">
            ¡Hola, {name.split(" ")[0]}!
          </PopoverTitle>
          <Button asChild variant="outline">
            <Link to="/settings" onClick={() => setOpen(false)}>
              Configuración
            </Link>
          </Button>
        </div>

        <List>
          <li className="rounded-[4px] bg-card p-3 first:rounded-t-[20px]">
            <RadioGroup
              aria-label="Tema"
              value={theme}
              onValueChange={(next) => setTheme(next)}
              className="grid grid-cols-3 gap-0.5"
            >
              {THEMES.map(({ value, label, icon: Icon }) => {
                const selected = theme === value
                return (
                  <Radio.Root
                    key={value}
                    value={value}
                    nativeButton
                    render={<button type="button" />}
                    className="state-layer flex h-10 min-w-0 items-center justify-center gap-1.5 rounded-lg bg-muted px-1 text-xs font-medium text-muted-foreground transition-[color,background-color,border-radius] duration-200 outline-none select-none first:rounded-l-[20px] last:rounded-r-[20px] focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset data-checked:rounded-[20px] data-checked:bg-primary data-checked:text-primary-foreground data-checked:focus-visible:ring-primary-foreground"
                  >
                    <Icon className="size-[1.125rem]" filled={selected} />
                    {label}
                  </Radio.Root>
                )
              })}
            </RadioGroup>
          </li>
          {install.available && (
            <ListRow
              leading={<InstallMobileIcon />}
              title="Instalar app"
              onClick={() => {
                setOpen(false)
                install.trigger()
              }}
            />
          )}
          <ListRow leading={<LogoutIcon />} title="Cerrar sesión" onClick={handleSignOut} />
        </List>

        <p
          className="pt-3 pb-1 text-center text-xs text-muted-foreground tabular-nums"
          title={versionDetail()}
        >
          {versionLabel}
        </p>
      </PopoverContent>
      <InstallInstructions
        state={install.state}
        open={install.showIosHelp}
        onOpenChange={install.setShowIosHelp}
      />
    </Popover>
  )
}
