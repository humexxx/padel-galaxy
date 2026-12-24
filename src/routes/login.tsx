import * as React from "react"
import { Link, useSearchParams } from "react-router"

import { BrandLogo } from "@/components/brand-logo"
import { LoginForm } from "@/components/login-form"
import type { LoginMode } from "@/components/login/auth-problem"
import { BallPlanet } from "@/components/login/ball-planet"
import { useRoomForKeyboard } from "@/components/login/use-room-for-keyboard"
import { useAppSettings } from "@/hooks/use-settings"

/** `?mode=signup` opens it ready to create an account, if sign-ups are open. */
export function LoginPage() {
  const [searchParams, setSearchParams] = useSearchParams()
  const { signupsEnabled } = useAppSettings().settings
  const mode: LoginMode =
    signupsEnabled && searchParams.get("mode") === "signup" ? "signup" : "signin"
  const signup = mode === "signup"
  const title = signup ? "Creá tu cuenta" : "Ingresá a tu cuenta"
  const subtitle = !signupsEnabled
    ? "El registro está cerrado. Si te invitaron, entrá con Google usando ese mismo email."
    : signup
      ? "¿Te invitaron? Usá ese mismo email."
      : "Para ver y organizar tus pozos"

  const pageRef = React.useRef<HTMLElement>(null)
  const submitRef = React.useRef<HTMLButtonElement>(null)
  useRoomForKeyboard(pageRef, submitRef)

  // Links here can be at the foot of a long page, and the scroll stays.
  React.useLayoutEffect(() => {
    // Without this the focus stays on the link that is gone. Not on the first
    // field: a phone's keyboard would cover the button for Google.
    pageRef.current?.focus({ preventScroll: true })
    pageRef.current?.scrollIntoView()
  }, [])

  React.useEffect(() => {
    document.title = `${title} · Padel Galaxy`
    return () => {
      document.title = "Padel Galaxy"
    }
  }, [title])

  function setMode(next: LoginMode) {
    setSearchParams(
      (params) => {
        if (next === "signup") params.set("mode", next)
        else params.delete("mode")
        return params
      },
      { replace: true },
    )
  }

  return (
    <main
      ref={pageRef}
      tabIndex={-1}
      aria-labelledby="page-title"
      className="flex min-h-svh flex-col pb-(--keyboard,0px) [--surface:var(--background)] md:justify-center md:p-6 md:pb-[calc(1.5rem+var(--keyboard,0px))] md:[--surface:var(--card)] outline-none"
    >
      <div className="mx-auto flex w-full max-w-md flex-1 flex-col px-6 pt-4 pb-[max(1.5rem,env(safe-area-inset-bottom))] md:grid md:max-w-[65rem] md:flex-none md:grid-cols-2 md:gap-x-12 md:rounded-[28px] md:bg-card md:p-9">
        <div className="flex flex-1 flex-col">
          <Link
            to="/"
            className="flex min-h-12 w-fit items-center rounded-lg outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <BrandLogo />
          </Link>
          <div className="relative flex-1 md:order-last md:min-h-80">
            {/* The picture takes the room that is left. When that is too little
                to be worth it, it wraps to a second column, out of view. */}
            <div className="absolute inset-0 flex flex-col flex-wrap content-start overflow-hidden">
              <span className="w-full" />
              <BallPlanet
                position={signup ? 0.22 : 0.76}
                className="mx-auto min-h-24 w-full max-w-72 grow basis-24 md:mx-0 md:mt-auto md:max-w-96 md:grow-0 md:basis-auto"
              />
            </div>
          </div>
          <div aria-live="polite" className="md:mt-6">
            <h1
              id="page-title"
              className="text-[2rem] leading-10 text-balance lg:text-[2.75rem] lg:leading-13"
            >
              {title}
            </h1>
            <p className="mt-2 text-base text-pretty text-muted-foreground">{subtitle}</p>
          </div>
        </div>
        <LoginForm
          mode={mode}
          onModeChange={signupsEnabled ? setMode : undefined}
          submitRef={submitRef}
          className="mt-6 md:mt-18"
        />
      </div>
    </main>
  )
}
