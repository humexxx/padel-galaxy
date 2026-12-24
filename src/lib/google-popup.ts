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

/** Firebase gives up by itself before this, except on a stalled download. */
const GIVE_UP_MS = 60_000

/** Loads the code of the window. False if it couldn't: a tap tries again. */
export async function warmUpGoogle(auth: Auth): Promise<boolean> {
  const resolver = (auth as unknown as { _popupRedirectResolver?: ResolverInternals })
    ._popupRedirectResolver
  if (!resolver) return false
  return Promise.race([
    resolver._initialize(auth).then(
      () => true,
      () => false,
    ),
    new Promise<false>((resolve) => setTimeout(() => resolve(false), GIVE_UP_MS)),
  ])
}
