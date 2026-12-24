import * as React from "react"
import { useNavigate } from "react-router"

import {
  DeleteIcon,
  FolderIcon,
  MoreVertIcon,
  SportsScoreIcon,
  WandStarsIcon,
} from "@/components/icons"
import { DeletePozoDialog } from "@/components/pozo/delete-pozo-dialog"
import { GroupPicker } from "@/components/pozo/group-picker"
import { usePozoSearch } from "@/components/pozo/use-pozo-search"
import { PageHeader } from "@/components/shell/page-header"
import { Button } from "@/components/ui/button"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { useCanDeletePozo } from "@/hooks/use-can-delete-pozo"
import { useGroups } from "@/hooks/use-groups"
import type { Pozo } from "@/lib/pozo/types"

type Props = {
  pozo: Pozo
  /** What the pozo is: "8 jugadores · 2 canchas". Follows the group's name. */
  subtitle: string
  /** Each of these is left out when the viewer can't do it, or not now. */
  onChangeGroup?: (groupId: string | undefined) => void
  /** Asks first. The question belongs to the page, which outlives this bar. */
  onFinish?: () => void
  onFillRandomly?: () => void
}

/** The pozo's app bar. What isn't needed on every round lives in its menu. */
export function PozoHeader({ pozo, subtitle, onChangeGroup, onFinish, onFillRandomly }: Props) {
  const navigate = useNavigate()
  const search = usePozoSearch()
  const { groups } = useGroups()
  const canDelete = useCanDeletePozo()(pozo)
  const [dialog, setDialog] = React.useState<"group" | "delete" | null>(null)
  const close = () => setDialog(null)

  const group = pozo.groupId && groups.find((g) => g.id === pozo.groupId)
  const hasMenu = onChangeGroup || onFinish || onFillRandomly || canDelete

  return (
    <>
      <PageHeader
        title={pozo.name}
        subtitle={group ? `${group.name} · ${subtitle}` : subtitle}
        back="/pozos"
        search={search}
        actions={
          hasMenu && (
            <DropdownMenu>
              <DropdownMenuTrigger
                render={<Button variant="ghost" size="icon" aria-label="Más opciones" />}
              >
                <MoreVertIcon />
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-60">
                {onChangeGroup && (
                  <DropdownMenuItem onClick={() => setDialog("group")}>
                    <FolderIcon />
                    Cambiar grupo
                  </DropdownMenuItem>
                )}
                {onFillRandomly && (
                  <DropdownMenuItem onClick={onFillRandomly}>
                    <WandStarsIcon />
                    Resultados al azar
                  </DropdownMenuItem>
                )}
                {onFinish && (
                  <DropdownMenuItem onClick={onFinish}>
                    <SportsScoreIcon />
                    Finalizar pozo
                  </DropdownMenuItem>
                )}
                {canDelete && (
                  <>
                    {(onChangeGroup || onFillRandomly || onFinish) && <DropdownMenuSeparator />}
                    <DropdownMenuItem variant="destructive" onClick={() => setDialog("delete")}>
                      <DeleteIcon />
                      Eliminar pozo
                    </DropdownMenuItem>
                  </>
                )}
              </DropdownMenuContent>
            </DropdownMenu>
          )
        }
      />
      {onChangeGroup && (
        <GroupPicker
          open={dialog === "group"}
          onOpenChange={(open) => !open && close()}
          groupId={pozo.groupId}
          onChange={onChangeGroup}
        />
      )}
      <DeletePozoDialog
        pozo={dialog === "delete" ? pozo : null}
        onClose={close}
        // Leave first: this page would show "No encontramos este pozo" otherwise.
        onDelete={() => navigate("/pozos", { replace: true })}
      />
    </>
  )
}
