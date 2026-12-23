/** Ein Zeitgeber, der die App nicht am Beenden hindert; im Test ersetzt ihn einer von Hand. */
import type { Disposable } from '../ports/disposable'

export const defaultTimer = (ms: number, done: () => void): Disposable => {
  const handle = setTimeout(done, ms)
  handle.unref?.()
  return { dispose: () => clearTimeout(handle) }
}
