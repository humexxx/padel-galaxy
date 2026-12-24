import * as React from "react"
import { updateProfile } from "firebase/auth"
import { toast } from "sonner"

import { Button } from "@/components/ui/button"
import { ResponsiveDialog } from "@/components/ui/responsive-dialog"
import { Spinner } from "@/components/ui/spinner"
import { TextField } from "@/components/ui/text-field"
import { useAuth } from "@/contexts/auth-context"
import { saveUserProfile } from "@/lib/user-profile"

type Props = {
  open: boolean
  onOpenChange: (open: boolean) => void
  /** The saved name, straight from the profile's stream. */
  name: string
}

export function NameDialog({ open, onOpenChange, name }: Props) {
  const { user } = useAuth()
  const formId = React.useId()
  const inputRef = React.useRef<HTMLInputElement>(null)
  // Null until something is typed: until then a name saved on another device
  // shows up here too, and after that it can't replace what is being written.
  const [draft, setDraft] = React.useState<string | null>(null)
  const [error, setError] = React.useState<string | null>(null)
  const [saving, setSaving] = React.useState(false)

  // Each time it opens, it starts from the saved name.
  const [wasOpen, setWasOpen] = React.useState(open)
  if (open !== wasOpen) {
    setWasOpen(open)
    if (open) {
      setDraft(null)
      setError(null)
    }
  }

  const value = draft ?? name

  function handleOpenChange(next: boolean) {
    if (!saving) onOpenChange(next)
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (!user || saving) return
    const clean = value.trim()
    if (!clean) {
      setError("El nombre no puede estar vacío")
      inputRef.current?.focus()
      return
    }
    if (clean === name) return onOpenChange(false)
    setSaving(true)
    try {
      if (clean !== (user.displayName ?? "")) {
        await updateProfile(user, { displayName: clean })
      }
      await saveUserProfile({ uid: user.uid, displayName: clean })
      await user.reload()
      toast.success("Cambios guardados")
      onOpenChange(false)
    } catch (err) {
      console.error("Error saving profile:", err)
      // Next to the name and not in a toast, which would cover it.
      setError("No se pudo guardar. Probá de nuevo.")
    } finally {
      setSaving(false)
    }
  }

  return (
    <ResponsiveDialog
      open={open}
      onOpenChange={handleOpenChange}
      title="Tu nombre"
      description={
        <span className="block text-pretty">
          Los pozos terminados conservan el nombre que tenías cuando se jugaron.
        </span>
      }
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
            {saving && <Spinner />}
            {saving ? "Guardando…" : "Guardar"}
          </Button>
        </>
      }
    >
      <form id={formId} onSubmit={handleSubmit} noValidate className="pt-2">
        <TextField
          ref={inputRef}
          autoFocus
          autoComplete="name"
          autoCapitalize="words"
          enterKeyHint="done"
          label="Nombre"
          // The longest name the roster takes.
          maxLength={80}
          supporting="Así te ven los demás jugadores"
          value={value}
          error={error ?? undefined}
          readOnly={saving}
          onChange={(e) => {
            setDraft(e.target.value)
            setError(null)
          }}
        />
      </form>
    </ResponsiveDialog>
  )
}
