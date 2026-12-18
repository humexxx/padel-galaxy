import { Link } from "react-router"
import { ArrowRightIcon } from "lucide-react"

import { Heading } from "@/components/ui/typography"

/**
 * Closing CTA. Mirrors the hero's spotlight treatment (radial gradient
 * tinted with the app's primary indigo, anchored at the bottom) so the
 * page opens and closes with the same visual rhyme.
 */
export function LandingCta() {
  return (
    <section className="relative overflow-hidden border-b border-zinc-200/80 bg-white">
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            "radial-gradient(50% 60% at 50% 100%, oklch(0.55 0.10 265 / 0.12) 0%, rgba(255,255,255,0) 70%)",
        }}
      />
      <div className="relative mx-auto max-w-3xl px-4 py-28 text-center sm:px-6">
        <Heading level="h2" className="text-zinc-900">
          Listo para armar el próximo pozo.
        </Heading>
        <p className="mt-4 text-zinc-500">
          Probalo gratis. Tu primer pozo en menos de un minuto — y empezás a
          construir el historial del grupo desde el día uno.
        </p>
        <div className="mt-8 flex flex-col items-center justify-center gap-3 sm:flex-row">
          <Link
            to="/login"
            className="inline-flex h-11 items-center justify-center gap-2 rounded-full bg-[#0b57d0] px-6 text-[14px] font-medium text-white transition hover:bg-[#0a4fbd]"
          >
            Empezar ahora
            <ArrowRightIcon className="size-4" />
          </Link>
        </div>
      </div>
    </section>
  )
}
