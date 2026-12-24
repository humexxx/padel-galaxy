import { browserPopupRedirectResolver, type Auth, type PopupRedirectResolver } from "firebase/auth"

/**
 * Google's sign-in window needs code from two other servers. On phones and in
 * Safari, Firebase loads it before it says who is signed in, so every start of
 * the app waited for it: up to a minute with a bad signal. Here it waits for
 * someone who isn't signed in.
 *
 * It has to be loaded before the tap all the same: Safari blocks a window that
 * opens after a wait. Firebase has no public way to ask for that, hence the
 * two internal names, which google-popup.test.ts checks on every update.
 */
type ResolverInternals = {
  readonly _shouldInitProactively: boolean
  _initialize(auth: Auth): Promise<unknown>
}

// Outside a browser (the tests) Firebase leaves an error in its place.
const Resolver =
  typeof browserPopupRedirectResolver === "function"
    ? (browserPopupRedirectResolver as unknown as new () => ResolverInternals)
    : null

function withoutEarlyLoad(Base: new () => ResolverInternals) {
  class LazyResolver extends Base {}
  Object.defineProperty(LazyResolver.prototype, "_shouldInitProactively", { value: false })
  return LazyResolver as unknown as PopupRedirectResolver
}

export const googlePopupResolver = Resolver ? withoutEarlyLoad(Resolver) : undefined

/** Whether this browser blocks the window unless its code is already there. */
export function googleNeedsWarmUp(): boolean {
  return Resolver !== null && new Resolver()._shouldInitProactively
}

/** A tap on the button still works after this long, only with less certainty. */
const GIVE_UP_MS = 5_000

/** Loads the code of the window. Never rejects: the tap tries again. */
export async function warmUpGoogle(auth: Auth): Promise<void> {
  const resolver = (auth as unknown as { _popupRedirectResolver?: ResolverInternals })
    ._popupRedirectResolver
  await Promise.race([
    resolver?._initialize(auth).catch(() => {}),
    new Promise((resolve) => setTimeout(resolve, GIVE_UP_MS)),
  ])
}
