import { useLocation } from "react-router"

import { PageContainer } from "@/components/page-container"
import { PozoForm } from "@/components/pozo/pozo-form"

export function NuevoPozoPage() {
  const { key } = useLocation()
  return (
    <PageContainer>
      {/* Asking for another pozo from this very page starts over. */}
      <PozoForm key={key} />
    </PageContainer>
  )
}
