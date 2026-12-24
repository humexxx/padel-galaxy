import { toast } from "sonner"

import { LogoMark } from "@/components/brand-logo"
import {
  AddBoxIcon,
  CloseIcon,
  ContentCopyIcon,
  DownloadIcon,
  ExploreIcon,
  InstallMobileIcon,
  IosShareIcon,
  MoreHorizIcon,
  MoreVertIcon,
  NotesIcon,
  type IconComponent,
} from "@/components/icons"
import { Button } from "@/components/ui/button"
import { ListRow } from "@/components/ui/list"
import { ResponsiveDialog } from "@/components/ui/responsive-dialog"
import { useInstallAction } from "@/hooks/use-install-action"
import { setInstallBannerDismissed, useInstallBannerDismissed } from "@/lib/preferences"
import { useInstallState, type InstallState } from "@/lib/pwa"
import { cn } from "@/lib/utils"

type Step = {
  title: string
  supporting?: string
  /** What to look for on the screen. Without one, the app's own icon. */
  icon?: IconComponent
}

type Guide = {
  title: string
  description: string
  steps: Step[]
  /** What to do when the steps don't match what the user sees. */
  otherwise?: string
  /** Offer to continue in Safari. */
  safari?: boolean
}

/**
 * From the browser's own number: iOS 26 froze the one of the system at 18.
 * Zero in the browser built into another app, where none of this applies.
 */
function safariVersion(): number {
  return Number(/Version\/(\d+)/.exec(navigator.userAgent)?.[1] ?? 0)
}

/**
 * Safari on an iPhone keeps moving its share button: in the bar until iOS 18,
 * under ••• in 26, and in the menu before the address in 27. In the other two
 * layouts one can choose in its settings, and on an iPad, it is in the bar.
 */
function safariSteps(iPad: boolean, version: number): Step[] {
  const recent = version >= 26
  const add: Step[] = [
    {
      title: "Elegí Agregar a Inicio",
      supporting: recent ? "Si no aparece, tocá Ver más" : "Está más abajo en la lista",
      icon: AddBoxIcon,
    },
    {
      title: "Tocá Agregar",
      supporting: recent ? "Dejá activado Abrir como app web" : undefined,
    },
  ]
  if (iPad || !recent) {
    return [{ title: "Tocá Compartir en la barra de Safari", icon: IosShareIcon }, ...add]
  }
  const skip = "Si ya ves Compartir, salteá este paso"
  return [
    version >= 27
      ? {
          title: "Abrí el menú de la página",
          supporting: `A la izquierda de la dirección. ${skip}`,
          icon: NotesIcon,
        }
      : {
          title: "Tocá Más",
          supporting: `A la derecha de la dirección. ${skip}`,
          icon: MoreHorizIcon,
        },
    { title: "Tocá Compartir", icon: IosShareIcon },
    ...add,
  ]
}

/** Every state that isn't a one-tap install gets one. */
function guideFor(state: InstallState): Guide | null {
  const ua = navigator.userAgent

  if (state === "ios" || state === "ios-other") {
    const iPad = !/iPhone|iPod/.test(ua)
    const device = iPad ? "iPad" : "iPhone"
    const guide = {
      title: `Instalar en tu ${device}`,
      description: `Queda como una app más en tu ${device}`,
    }
    const version = safariVersion()
    if (state === "ios" && version > 0) return { ...guide, steps: safariSteps(iPad, version) }
    return {
      ...guide,
      steps: [
        /CriOS/.test(ua)
          ? {
              title: "Tocá Compartir",
              supporting: "A la derecha de la dirección",
              icon: IosShareIcon,
            }
          : { title: "Abrí el menú del navegador y tocá Compartir", icon: IosShareIcon },
        {
          title: "Elegí Agregar a Inicio",
          supporting: "También puede decir Agregar a la pantalla principal",
          icon: AddBoxIcon,
        },
        { title: "Tocá Agregar" },
      ],
      otherwise:
        "¿No te aparece? Abrila en Safari. Si el botón no responde, copiá el link y pegalo ahí.",
      safari: true,
    }
  }

  if (state === "manual") {
    const android = /Android/.test(ua)
    return {
      title: "Instalar desde el menú del navegador",
      description:
        "Tu navegador no nos deja hacerlo con un toque. Suele pasar si ya la tenés, o si cerraste el aviso hace poco.",
      steps: [
        {
          title: "Abrí el menú del navegador",
          supporting: "Suele estar arriba a la derecha",
          icon: MoreVertIcon,
        },
        android
          ? {
              title: "Elegí Instalar",
              supporting: "También puede decir Agregar a la pantalla principal",
              icon: InstallMobileIcon,
            }
          : {
              title: "Elegí Instalar página como app",
              supporting: "En Chrome está en Transmitir, guardar y compartir",
              icon: DownloadIcon,
            },
        { title: "Confirmá con Instalar" },
      ],
      otherwise: `¿No te aparece? Fijate ${
        android ? "en tu pantalla de inicio" : "entre tus aplicaciones"
      }: puede que ya esté instalada.`,
    }
  }

  return null
}

function StepRow({ number, step }: { number: number; step: Step }) {
  const Icon = step.icon
  return (
    <ListRow
      leading={
        <span className="flex size-6 items-center justify-center rounded-full bg-secondary text-xs font-medium text-secondary-foreground tabular-nums">
          {number}
        </span>
      }
      title={<span className="whitespace-normal">{step.title}</span>}
      supporting={step.supporting}
      trailing={
        <span
          className={cn(
            "flex size-10 items-center justify-center rounded-xl",
            Icon ? "bg-muted text-foreground" : "bg-primary text-primary-foreground",
          )}
        >
          {Icon ? <Icon /> : <LogoMark className="size-6" />}
        </span>
      }
    />
  )
}

/**
 * Best-effort jump to Safari. `x-safari-https:` is an undocumented scheme
 * Chrome on iOS hands off to the system, which routes it to Safari. Apple
 * publishes no supported way to do this, so it may silently do nothing —
 * which is why the dialog stays open behind it with the copy-link fallback
 * still on screen.
 */
function openInSafari() {
  const { host, pathname, search } = window.location
  window.location.href = `x-safari-https://${host}${pathname}${search}`
}

async function copyAppUrl() {
  try {
    await navigator.clipboard.writeText(window.location.origin)
    toast.success("Link copiado. Pegalo en Safari.")
  } catch {
    toast.error("No se pudo copiar el link: " + window.location.host)
  }
}

/**
 * Whatever the browser can't do for the user, spell out. Every state that
 * isn't a one-tap install lands here rather than showing nothing.
 */
export function InstallInstructions({
  state,
  open,
  onOpenChange,
}: {
  state: InstallState
  open: boolean
  onOpenChange: (open: boolean) => void
}) {
  const guide = guideFor(state)
  if (!guide) return null

  return (
    <ResponsiveDialog
      open={open}
      onOpenChange={onOpenChange}
      title={guide.title}
      description={guide.description}
      closeButton
      footer={
        guide.safari && (
          <>
            <Button variant="ghost" className="text-primary" onClick={copyAppUrl}>
              <ContentCopyIcon />
              Copiar el link
            </Button>
            <Button variant="secondary" onClick={openInSafari}>
              <ExploreIcon />
              Abrir en Safari
            </Button>
          </>
        )
      }
    >
      <ol data-slot="list" className="flex flex-col gap-0.5">
        {guide.steps.map((step, i) => (
          <StepRow key={step.title} number={i + 1} step={step} />
        ))}
      </ol>
      {guide.otherwise && (
        <p className="px-4 pt-4 text-sm text-pretty text-muted-foreground">{guide.otherwise}</p>
      )}
    </ResponsiveDialog>
  )
}

/**
 * Persistent, low-key install entry point, the "simple promotion" pattern.
 * Renders nothing unless the browser can actually install (or is iOS Safari,
 * where the user has to do it by hand through the Share sheet).
 */
export function InstallAppButton({ className }: { className?: string }) {
  const state = useInstallState()
  const { trigger, showIosHelp, setShowIosHelp } = useInstallAction(state)

  if (state === "installed" || state === "hidden") return null

  return (
    <>
      <Button
        variant="ghost"
        aria-label="Instalar app"
        onClick={trigger}
        className={cn("min-w-12 px-3 text-primary has-[>svg:first-child]:pl-3", className)}
      >
        <DownloadIcon />
        <span className="hidden sm:inline">Instalar</span>
      </Button>
      <InstallInstructions state={state} open={showIosHelp} onOpenChange={setShowIosHelp} />
    </>
  )
}

/**
 * Phone-sized install promotion. On phones the app bar belongs to the page's
 * title, so the invitation is a line above the content.
 *
 * Deliberately NOT a modal: an interstitial that blocks the app is the
 * "aggressive" pattern, and it costs more engagement than it wins installs.
 * Dismissal is permanent (see `useInstallBannerDismissed`); the account menu
 * keeps the door open afterwards.
 */
export function InstallAppBanner() {
  const state = useInstallState()
  const dismissed = useInstallBannerDismissed()
  const { trigger, showIosHelp, setShowIosHelp } = useInstallAction(state)

  // "manual" usually means already-installed; nagging there would be noise.
  // The account menu entry still covers it.
  const actionable = state === "prompt" || state === "ios" || state === "ios-other"
  if (dismissed || !actionable) return null

  return (
    <>
      <div
        role="region"
        aria-label="Instalar la app"
        className={cn(
          // Phones only: on a wider screen the account menu is enough. One
          // banner at a time, too: verifying the email comes first.
          "mx-4 mt-2 flex h-12 items-center rounded-2xl bg-secondary/60 pl-4 text-secondary-foreground sm:hidden [[data-slot=verify-email-banner]~&]:hidden",
          // Chrome's offer arrives when the page is already on screen.
          state === "prompt" &&
            "overflow-hidden transition-[height,margin,opacity] duration-300 starting:mt-0 starting:h-0 starting:opacity-0 motion-reduce:transition-none",
        )}
      >
        <InstallMobileIcon className="mr-3 size-5 shrink-0" />
        <p className="min-w-0 flex-1 truncate text-sm font-medium">Instalá Padel Galaxy</p>
        <Button variant="ghost" className="px-3 text-primary" onClick={trigger}>
          Instalar
        </Button>
        <Button
          variant="ghost"
          size="icon"
          aria-label="No mostrar más"
          onClick={() => setInstallBannerDismissed(true)}
        >
          <CloseIcon className="size-5" />
        </Button>
      </div>
      <InstallInstructions state={state} open={showIosHelp} onOpenChange={setShowIosHelp} />
    </>
  )
}
