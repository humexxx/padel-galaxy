import { useTheme } from "next-themes"
import { Toaster as Sonner, type ToasterProps } from "sonner"

import { ErrorIcon, ProgressActivityIcon, WarningIcon } from "@/components/icons"
import { useIsMobile } from "@/hooks/use-media-query"

const aboveBars = {
  bottom:
    "calc(max(var(--bottom-bars, 0px), var(--sheet-footer, 0px), env(safe-area-inset-bottom, 0px)) + var(--keyboard, 0px) + 12px)",
  left: 16,
  right: 16,
}

/**
 * Material's snackbar: one dark line at the bottom of the screen, above
 * the bars or the floating button the page has there (`--bottom-bars`, set
 * by the app shell) and above the keyboard.
 */
const Toaster = (props: ToasterProps) => {
  const { theme = "system" } = useTheme()
  const isMobile = useIsMobile()

  return (
    <Sonner
      theme={theme as ToasterProps["theme"]}
      containerAriaLabel="Avisos"
      position={isMobile ? "bottom-center" : "bottom-left"}
      // Sonner's own phone width, that of `mobileOffset`, ends at 600px: before ours.
      offset={isMobile ? aboveBars : { bottom: 24, left: 24 }}
      mobileOffset={aboveBars}
      icons={{
        success: null,
        info: null,
        warning: <WarningIcon className="size-5" />,
        error: <ErrorIcon className="size-5" />,
        loading: <ProgressActivityIcon className="size-5 animate-spin" />,
      }}
      style={
        {
          "--normal-bg": "var(--inverse-surface)",
          "--normal-text": "var(--inverse-foreground)",
          "--normal-border": "transparent",
          "--border-radius": "0.5rem",
        } as React.CSSProperties
      }
      toastOptions={{
        classNames: {
          toast: "min-h-12 font-sans! text-sm shadow-elevation-3!",
          title: "font-normal!",
          description: "text-current! opacity-80",
          actionButton: "bg-transparent! font-medium! text-inverse-primary! text-sm! h-8! relative! after:absolute after:-inset-2 focus-visible:shadow-none! focus-visible:outline-2! focus-visible:outline-solid! focus-visible:outline-inverse-primary!",
        },
      }}
      {...props}
    />
  )
}

export { Toaster }
