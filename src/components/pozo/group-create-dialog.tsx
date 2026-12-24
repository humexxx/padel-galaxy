import * as React from "react"
import { collection, doc } from "firebase/firestore"
import { toast } from "sonner"

import { Button } from "@/components/ui/button"
import { ResponsiveDialog } from "@/components/ui/responsive-dialog"
import { TextField } from "@/components/ui/text-field"
import { useAuth } from "@/contexts/auth-context"
import { db } from "@/lib/firebase"
import { createGroup, findGroupByName, type GroupRecord } from "@/lib/groups"

type Props = {
  open: boolean
  onOpenChange: (open: boolean) => void
  groups: GroupRecord[]
}

export function GroupCreateDialog({ open, onOpenChange, groups }: Props) {
  const { user } = useAuth()
  const formId = React.useId()
  const inputRef = React.useRef<HTMLInputElement>(null)
  const [name, setName] = React.useState("")
  const [error, setError] = React.useState<string | null>(null)

  function handleOpenChange(next: boolean) {
    setError(null)
    onOpenChange(next)
  }

  function reject(message: string) {
    setError(message)
    inputRef.current?.focus()
  }

  async function create(ownerId: string, clean: string) {
    try {
      const id = doc(collection(db, "groups")).id
      await createGroup({ id, ownerId, name: clean })
      toast.success("Grupo creado")
    } catch (err) {
      console.error("Error creating group:", err)
      toast.error("No se pudo crear el grupo")
      setName(clean)
    }
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    // A second tap gets here while the dialog closes.
    if (!user || !open) return
    const clean = name.trim()
    if (!clean) return reject("Ponele un nombre")
    if (findGroupByName(groups, clean)) return reject("Ya existe un grupo con ese nombre")

    // Closes without waiting: the group is in the list right away, and without
    // a connection the write only settles when it's back.
    setName("")
    handleOpenChange(false)
    void create(user.uid, clean)
  }

  return (
    <ResponsiveDialog
      open={open}
      onOpenChange={handleOpenChange}
      title="Nuevo grupo"
      description="Junta varios pozos en una sola tabla general."
      footer={
        <>
          <Button
            type="button"
            variant="ghost"
            className="hidden text-primary sm:inline-flex"
            onClick={() => handleOpenChange(false)}
          >
            Cancelar
          </Button>
          <Button type="submit" form={formId}>
            Crear grupo
          </Button>
        </>
      }
    >
      <form id={formId} onSubmit={handleSubmit} noValidate className="pt-2">
        <TextField
          ref={inputRef}
          autoFocus
          autoComplete="off"
          autoCapitalize="sentences"
          enterKeyHint="done"
          label="Nombre del grupo"
          example="Liga interna 2026"
          value={name}
          error={error ?? undefined}
          onChange={(e) => {
            setName(e.target.value)
            setError(null)
          }}
        />
      </form>
    </ResponsiveDialog>
  )
}
