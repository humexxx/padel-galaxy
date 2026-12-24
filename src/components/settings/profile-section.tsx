import * as React from "react"

import { BadgeIcon, EditIcon, MailIcon } from "@/components/icons"
import { NameDialog } from "@/components/settings/name-dialog"
import { List, ListRow, ListSection } from "@/components/ui/list"

export function ProfileSection({ name, email }: { name: string; email: string }) {
  const [editing, setEditing] = React.useState(false)
  return (
    <ListSection title="Perfil">
      <List>
        <ListRow
          leading={<BadgeIcon />}
          title="Nombre"
          supporting={<span className="wrap-anywhere">{name || "Sin nombre"}</span>}
          trailing={<EditIcon className="size-5" />}
          onClick={() => setEditing(true)}
        />
        <ListRow
          leading={<MailIcon />}
          title="Email"
          supporting={
            <>
              <span className="block wrap-anywhere">{email}</span>
              <span className="block text-xs">Lo usás para entrar y no se puede cambiar</span>
            </>
          }
        />
      </List>
      <NameDialog open={editing} onOpenChange={setEditing} name={name} />
    </ListSection>
  )
}
