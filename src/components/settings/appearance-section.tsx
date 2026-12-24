import { useTheme } from "next-themes"

import {
  AutoAwesomeIcon,
  BrightnessAutoIcon,
  DarkModeIcon,
  LightModeIcon,
  type IconComponent,
} from "@/components/icons"
import { ChoiceTiles } from "@/components/settings/choice-tiles"
import { List, ListSection, SwitchRow } from "@/components/ui/list"
import { setShootingStarsEnabled, useShootingStarsEnabled } from "@/lib/preferences"

type Theme = "light" | "dark" | "system"

const THEMES: { value: Theme; label: string; icon: IconComponent }[] = [
  { value: "light", label: "Claro", icon: LightModeIcon },
  { value: "dark", label: "Oscuro", icon: DarkModeIcon },
  { value: "system", label: "Automático", icon: BrightnessAutoIcon },
]

export function AppearanceSection() {
  const { setTheme, theme = "system" } = useTheme()
  const stars = useShootingStarsEnabled()
  return (
    <ListSection title="Apariencia">
      <div className="space-y-0.5">
        <ChoiceTiles
          joined
          label="Tema"
          value={theme as Theme}
          onChange={setTheme}
          choices={THEMES.map(({ value, label, icon: Icon }) => ({
            value,
            label,
            visual: <Icon className="size-8" filled={value === theme} />,
          }))}
        />
        <List className="[&>li:first-child]:rounded-t-[4px]">
          <SwitchRow
            leading={<AutoAwesomeIcon />}
            title="Estrellas fugaces"
            supporting="Cruzan el fondo cada tanto y gastan un poco de batería"
            checked={stars}
            onCheckedChange={setShootingStarsEnabled}
          />
        </List>
      </div>
      <p className="px-4 text-xs text-muted-foreground">Solo cambia en este dispositivo</p>
    </ListSection>
  )
}
