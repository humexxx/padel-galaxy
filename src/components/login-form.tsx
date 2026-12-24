import * as React from "react"
import { useNavigate, useSearchParams } from "react-router"
import { toast } from "sonner"

import { ErrorIcon, InfoIcon, VisibilityIcon, VisibilityOffIcon } from "@/components/icons"
import {
  checkCredentials,
  describeAuthError,
  PASSWORD_RULE,
  type LoginMode,
  type LoginProblems,
} from "@/components/login/auth-problem"
import { GoogleButton } from "@/components/login/google-button"
import { Button } from "@/components/ui/button"
import { Spinner } from "@/components/ui/spinner"
import { TextField } from "@/components/ui/text-field"
import { useAuth } from "@/contexts/auth-context"
import { cn, safeNextPath } from "@/lib/utils"

type Props = {
  mode: LoginMode
  /** Left out while sign-ups are closed: there's nothing to switch to. */
  onModeChange?: (mode: LoginMode) => void
  submitRef?: React.Ref<HTMLButtonElement>
  className?: string
}

/** The same fields for coming in and for creating the account, so changing
 *  one's mind doesn't cost what is already typed. */
export function LoginForm({ mode, onModeChange, submitRef, className }: Props) {
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()
  const { signInWithEmail, signUpWithEmail, signInWithGoogle, googleLoading } = useAuth()

  const [email, setEmail] = React.useState("")
  const [password, setPassword] = React.useState("")
  const [showPassword, setShowPassword] = React.useState(false)
  const [pending, setPending] = React.useState<"email" | "google" | null>(null)
  const [problems, setProblems] = React.useState<LoginProblems>({})
  const emailRef = React.useRef<HTMLInputElement>(null)
  const passwordRef = React.useRef<HTMLInputElement>(null)

  const signup = mode === "signup"
  const busy = pending !== null

  function show(found: LoginProblems) {
    setProblems(found)
    if (found.email) emailRef.current?.focus()
    else if (found.password) passwordRef.current?.focus()
  }

  async function attempt(method: "email" | "google", run: () => Promise<void>) {
    setProblems({})
    setPending(method)
    try {
      await run()
      navigate(safeNextPath(searchParams.get("next")) ?? "/pozos", { replace: true })
    } catch (err) {
      const found = describeAuthError(err, method === "google" ? "google" : mode)
      // Without an invitation, a new account is in for a moment before it is
      // turned away, and the router leaves this page and comes back meanwhile.
      if (emailRef.current) show(found)
      else toast.error(Object.values(found)[0])
    } finally {
      setPending(null)
    }
  }

  function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (busy) return
    const found = checkCredentials(email, password)
    if (found) return show(found)
    void attempt("email", async () => {
      if (!signup) return signInWithEmail(email, password)
      await signUpWithEmail(email, password)
      toast.success("Cuenta creada")
    })
  }

  return (
    <form noValidate onSubmit={onSubmit} className={cn("flex flex-col", className)}>
      <GoogleButton
        loading={pending === "google" || googleLoading}
        disabled={busy || googleLoading}
        onClick={() => void attempt("google", signInWithGoogle)}
      />

      <p className="my-5 flex items-center gap-4 text-sm text-muted-foreground before:h-px before:flex-1 before:bg-border after:h-px after:flex-1 after:bg-border">
        o con tu email
      </p>

      <TextField
        ref={emailRef}
        id="email"
        name="email"
        type="email"
        label="Email"
        inputMode="email"
        autoComplete="username"
        autoCapitalize="none"
        autoCorrect="off"
        spellCheck={false}
        enterKeyHint="next"
        required
        readOnly={busy}
        value={email}
        error={problems.email}
        onChange={(e) => {
          setEmail(e.target.value)
          setProblems({})
        }}
        onKeyDown={(e) => {
          if (e.key !== "Enter" || password) return
          e.preventDefault()
          passwordRef.current?.focus()
        }}
        className="min-h-[4.75rem]"
      />
      <TextField
        ref={passwordRef}
        id="password"
        name="password"
        type={showPassword ? "text" : "password"}
        label="Contraseña"
        autoComplete={signup ? "new-password" : "current-password"}
        autoCapitalize="none"
        autoCorrect="off"
        spellCheck={false}
        enterKeyHint="go"
        required
        minLength={6}
        readOnly={busy}
        value={password}
        supporting={signup ? PASSWORD_RULE : undefined}
        error={problems.password}
        onChange={(e) => {
          setPassword(e.target.value)
          setProblems({})
        }}
        trailing={
          <Button
            type="button"
            variant="ghost"
            size="icon"
            // Keeps the focus, and with it the phone's keyboard, in the field.
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => setShowPassword((shown) => !shown)}
            aria-label={showPassword ? "Ocultar contraseña" : "Mostrar contraseña"}
            aria-pressed={showPassword}
          >
            {showPassword ? <VisibilityOffIcon /> : <VisibilityIcon />}
          </Button>
        }
        className="mt-3 min-h-[4.75rem]"
      />

      <div role="alert">
        {problems.general && (
          <Message
            icon={<ErrorIcon />}
            className="mt-2 bg-destructive-container text-destructive-container-foreground"
          >
            {problems.general}
          </Message>
        )}
        {problems.cancelled && (
          <Message icon={<InfoIcon />} className="mt-2 bg-muted text-muted-foreground">
            {problems.cancelled}
          </Message>
        )}
      </div>

      <div className="mt-6 flex items-center gap-2 md:mt-auto md:pt-6">
        {onModeChange && (
          <Button
            type="button"
            variant="ghost"
            disabled={busy}
            onClick={() => {
              setProblems({})
              onModeChange(signup ? "signin" : "signup")
            }}
            className="-ml-4 px-4 text-primary"
          >
            {signup ? "Ya tengo cuenta" : "Crear cuenta"}
          </Button>
        )}
        <Button
          ref={submitRef}
          type="submit"
          disabled={busy}
          className={cn("ml-auto min-w-32", pending === "email" && "disabled:opacity-100")}
        >
          {pending === "email" ? (
            <>
              <Spinner />
              {signup ? "Creando…" : "Ingresando…"}
            </>
          ) : signup ? (
            "Crear cuenta"
          ) : (
            "Ingresar"
          )}
        </Button>
      </div>
    </form>
  )
}

function Message({
  icon,
  className,
  children,
}: {
  icon: React.ReactNode
  className?: string
  children: React.ReactNode
}) {
  return (
    <p
      className={cn(
        "flex animate-in items-start gap-3 rounded-2xl px-4 py-3 text-sm duration-200 fade-in-0 [&>svg]:size-5 [&>svg]:shrink-0",
        className,
      )}
    >
      {icon}
      {children}
    </p>
  )
}
