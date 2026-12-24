import { Link } from "react-router"

import { ExploreIcon } from "@/components/icons"
import { FullScreenMessage } from "@/components/route-error"
import { Button } from "@/components/ui/button"

export function NotFoundPage() {
  return (
    <FullScreenMessage
      icon={ExploreIcon}
      title="No encontramos esta página"
      text="Puede que el link esté incompleto o que ya no exista."
      action={
        <Button asChild>
          <Link to="/">Ir al inicio</Link>
        </Button>
      }
    />
  )
}
