/**
 * Whether the work is done within `ms`. Without a connection a Firestore write
 * neither resolves nor fails: it waits for the signal to come back.
 */
export function settlesWithin(work: Promise<unknown>, ms = 5000): Promise<boolean> {
  return Promise.race([
    work.then(() => true),
    new Promise<false>((resolve) => setTimeout(() => resolve(false), ms)),
  ])
}
