import * as React from "react"

import { personName } from "@/components/admin/people"
import { MoreVertIcon } from "@/components/icons"
import { Button } from "@/components/ui/button"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { ListRow } from "@/components/ui/list"
import { Monogram } from "@/components/ui/monogram"
import type { UserProfile } from "@/lib/user-profile"

type Props = {
  person: UserProfile
  /** The row is the user's own account. */
  you?: boolean
  trailing?: React.ReactNode
  /** The items of the row's ⋮ menu. */
  menu?: React.ReactNode
}

/** Someone with an account. An unverified email is marked: it could have been
 *  typed by anyone. */
export function PersonRow({ person, you, trailing, menu }: Props) {
  const { displayName, email } = person
  const unverified = person.emailVerified !== true
  return (
    <ListRow
      leading={<Monogram name={personName(person)} />}
      title={
        <>
          {displayName || <Email>{email}</Email>}
          {you && " (vos)"}
        </>
      }
      supporting={
        <span className="flex flex-wrap gap-x-2">
          {displayName && <Email>{email}</Email>}
          {unverified && <span className="text-warning">Sin verificar</span>}
        </span>
      }
      trailing={trailing}
      action={menu && <RowMenu name={personName(person)}>{menu}</RowMenu>}
    />
  )
}

/** An address in full: cut short, the domain is what goes missing. When it
 *  needs a second line, it starts at the @. */
export function Email({ children }: { children: string }) {
  const at = children.indexOf("@")
  return (
    <span className="wrap-anywhere whitespace-normal">
      {children.slice(0, at)}
      <wbr />
      {children.slice(at)}
    </span>
  )
}

export function RowMenu({ name, children }: { name: string; children: React.ReactNode }) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        render={<Button variant="ghost" size="icon" aria-label={`Más opciones para ${name}`} />}
      >
        <MoreVertIcon />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-60">
        {children}
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
