import { LogoMark } from "@/components/brand-logo"

export function LandingFooter() {
  return (
    <footer className="flex items-center gap-2 py-8 text-sm text-muted-foreground">
      <LogoMark className="size-5" />© {new Date().getFullYear()} Padel Galaxy
    </footer>
  )
}
