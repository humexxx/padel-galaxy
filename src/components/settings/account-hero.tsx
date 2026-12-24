import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
import { initialsFrom } from "@/lib/utils"

/** Whose settings these are. */
export function AccountHero({
  name,
  email,
  photo,
}: {
  name: string
  email: string
  photo: string | null
}) {
  return (
    <div className="flex flex-col items-center gap-3 pt-2 pb-2 text-center">
      <Avatar className="size-24">
        <AvatarImage src={photo ?? ""} alt="" />
        <AvatarFallback className="bg-primary text-4xl font-normal text-primary-foreground">
          {initialsFrom(name)}
        </AvatarFallback>
      </Avatar>
      <div className="w-full">
        <p className="line-clamp-2 text-2xl leading-8 text-balance wrap-anywhere">{name}</p>
        <p className="truncate text-sm text-muted-foreground">{email}</p>
      </div>
    </div>
  )
}
