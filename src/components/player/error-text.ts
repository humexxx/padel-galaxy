import { FirebaseError } from "firebase/app"

/** What to tell the user. The errors the app throws are written for them;
 *  Firebase's are in English and meant for developers. */
export function errorText(err: unknown, fallback: string): string {
  return err instanceof Error && !(err instanceof FirebaseError) ? err.message : fallback
}
