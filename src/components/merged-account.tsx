import * as React from "react"

import { MergeIcon } from "@/components/icons"
import { FullScreenMessage } from "@/components/route-error"
import { Button } from "@/components/ui/button"
import { useAuth } from "@/contexts/auth-context"

/** For whoever signs in with the account that was closed when theirs were
 *  joined: there's nothing left in it. */
export function MergedAccount({ email }: { email: string | null }) {
  const { signOut } = useAuth()
  const [leaving, setLeaving] = React.useState(false)

  return (
    <FullScreenMessage
      alert
      icon={MergeIcon}
      title="Esta cuenta se unió con otra tuya"
      text={`Tus pozos y resultados están en ${email ?? "la otra"}. Si creés que es un error, avisale a quien organiza los pozos.`}
      action={
        <Button
          disabled={leaving}
          onClick={() => {
            setLeaving(true)
            signOut().catch(() => setLeaving(false))
          }}
        >
          Entrar con la otra cuenta
        </Button>
      }
    />
  )
}
