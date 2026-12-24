import { toast } from "sonner"

import { List, ListSection, ListSkeleton, SwitchRow } from "@/components/ui/list"
import { useAppSettings } from "@/hooks/use-settings"
import { saveAppSettings } from "@/lib/settings"

/** Whether anyone can create an account. Invited people always can. */
export function SignupsSection() {
  const { settings, hydrated } = useAppSettings()

  async function handleChange(signupsEnabled: boolean) {
    try {
      await saveAppSettings({ signupsEnabled })
      toast.success(signupsEnabled ? "Registro abierto" : "Registro cerrado")
    } catch (err) {
      console.error("Error toggling signups:", err)
      toast.error("No se pudo guardar el cambio")
    }
  }

  return (
    <ListSection title="Registro">
      {hydrated ? (
        <List>
          <SwitchRow
            title="Permitir cuentas nuevas"
            supporting={
              settings.signupsEnabled ? "Cualquiera puede registrarse" : "Solo con invitación"
            }
            checked={settings.signupsEnabled}
            onCheckedChange={handleChange}
          />
        </List>
      ) : (
        <ListSkeleton rows={1} avatar={false} />
      )}
    </ListSection>
  )
}
