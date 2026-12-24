import { toast } from "sonner"

import { ContentCopyIcon, InfoIcon, InstallMobileIcon } from "@/components/icons"
import { InstallInstructions } from "@/components/install-app"
import { List, ListRow, ListSection } from "@/components/ui/list"
import { useInstallMenuEntry } from "@/hooks/use-install-action"
import { versionDetail, versionLabel } from "@/lib/version"

export function AppSection() {
  const install = useInstallMenuEntry()

  async function copyVersion() {
    const detail = versionDetail()
    const copied = await navigator.clipboard
      ?.writeText(`${versionLabel}\n${detail}`)
      .then(() => true)
      .catch(() => false)
    toast(copied ? "Versión copiada" : versionLabel, { description: detail })
  }

  return (
    <ListSection title="App">
      <List>
        {install.available && (
          <ListRow
            leading={<InstallMobileIcon />}
            title="Instalar app"
            supporting="Se abre sin la barra del navegador"
            onClick={install.trigger}
          />
        )}
        <ListRow
          leading={<InfoIcon />}
          title="Versión"
          supporting={versionLabel}
          trailing={<ContentCopyIcon className="size-5" />}
          onClick={copyVersion}
        />
      </List>
      <InstallInstructions
        state={install.state}
        open={install.showIosHelp}
        onOpenChange={install.setShowIosHelp}
      />
    </ListSection>
  )
}
