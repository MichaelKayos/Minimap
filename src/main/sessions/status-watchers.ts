/** Wer den Status der Sessions braucht: offene Fenster und wer ohne Fenster zuhört, etwa eine Freigabe von Remote Control. */
import type { Disposable } from '../ports/disposable'

export function statusWatchers(hasWindows: () => boolean, begun: () => void) {
  const watchers = new Set<object>()
  return {
    hasSubscribers: () => watchers.size > 0 || hasWindows(),
    /** Fragt den Status auch ohne Fenster ab, bis der Aufrufer `dispose` ruft. */
    keepWatching(): Disposable {
      const watcher = {}
      watchers.add(watcher)
      begun()
      return { dispose: () => void watchers.delete(watcher) }
    }
  }
}
