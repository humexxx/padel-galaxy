import { useListSearch } from "@/components/history/use-list-search"
import { PageContainer } from "@/components/page-container"
import { AccountHero } from "@/components/settings/account-hero"
import { AccountSection } from "@/components/settings/account-section"
import { AppSection } from "@/components/settings/app-section"
import { AppearanceSection } from "@/components/settings/appearance-section"
import { ProfileSection } from "@/components/settings/profile-section"
import { SideSection } from "@/components/settings/side-section"
import { PageHeader } from "@/components/shell/page-header"
import { useAuth } from "@/contexts/auth-context"
import { useUserProfile } from "@/hooks/use-user-profile"

export function SettingsPage() {
  const { user } = useAuth()
  const { profile } = useUserProfile()
  const search = useListSearch("/historial", "Buscar por pozo, grupo o jugador")

  if (!user) return null

  const email = user.email ?? ""
  const name = profile?.displayName ?? user.displayName ?? ""

  return (
    <PageContainer className="max-w-2xl">
      <PageHeader title="Configuración" back="/pozos" search={search} />
      <AccountHero name={name || email.split("@")[0]} email={email} photo={user.photoURL} />
      <ProfileSection name={name} email={email} />
      <SideSection saved={profile?.preferredSide ?? null} />
      <AppearanceSection />
      <AppSection />
      <AccountSection email={email} />
    </PageContainer>
  )
}
