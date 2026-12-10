/**
 * Was die App tut, wenn ihr letztes Fenster zugeht oder man sie über das Dock
 * erneut öffnet. Die Entscheidungen sind rein; `compose.ts` hängt sie an Electron.
 */
import type { PlatformId } from '../ports/host-platform'

/** Auf macOS bleibt die App ohne Fenster im Dock, sonst beendet sie sich. */
export const quitsWhenAllClosed = (platform: PlatformId): boolean => platform !== 'darwin'

/** Wer die App ohne Fenster erneut aktiviert (macOS), bekommt die Startseite. */
export const showsStartOnActivate = (openWindows: number): boolean => openWindows === 0

interface LifecycleApp {
  on(event: 'window-all-closed' | 'activate', listener: () => void): unknown
}

interface WindowLifecycle {
  platform: PlatformId
  openWindowCount(): number
  showStartWindow(): void
  /** Über den Ablauf beim Beenden (`quit-flow.ts`), also mit Rückfrage. */
  requestQuit(): void
  /** Das Beenden ist beschlossen oder läuft: Dann öffnet sich kein Fenster mehr (app-rahmen/37). */
  quitting(): boolean
}

/** `window-all-closed` darf vor `ready` angemeldet werden, `activate` erst danach. */
export function followWindowLifecycle(
  app: LifecycleApp,
  event: 'window-all-closed' | 'activate',
  deps: WindowLifecycle
): void {
  if (event === 'window-all-closed') {
    app.on(event, () => {
      if (quitsWhenAllClosed(deps.platform)) deps.requestQuit()
    })
  } else {
    app.on(event, () => {
      if (!deps.quitting() && showsStartOnActivate(deps.openWindowCount())) deps.showStartWindow()
    })
  }
}
