/**
 * Was die App tut, wenn ihr letztes Fenster zugeht oder man sie über das Dock
 * erneut öffnet. Die Entscheidungen sind rein; `compose.ts` hängt sie an die Hülle.
 */
import type { PlatformId } from '../ports/host-platform'
import type { Settings } from '../settings'
import type { AppWindows, WindowParts } from '../windows'
import type { AppTrayParts } from './tray-parts'

/**
 * Schließen verbirgt das Fenster, solange der Tray steht und die Einstellung
 * „Knopf Schließen“ auf „in den Tray“ steht (ADR 0025, app-rahmen/79 und 80); mit
 * „beenden“ oder ohne Tray schließt es wie bisher (Ticket 81). Die Einstellung wird bei
 * jedem Schließen gelesen und gilt darum sofort. Der Hinweis beim ersten Verbergen
 * ist in den Einstellungen gemerkt.
 */
export function closeBehavior(
  tray: Pick<AppTrayParts, 'available'>,
  settings: Pick<Settings, 'get' | 'set'>
): Pick<WindowParts, 'hidesOnClose' | 'closeHint'> {
  return {
    hidesOnClose: () => tray.available() && settings.get('closeButton') === 'tray',
    closeHint: { shown: () => settings.get('closeHintShown'), remember: () => settings.set('closeHintShown', true) }
  }
}

/**
 * Auf macOS bleibt die App ohne Fenster im Dock, sonst beendet sie sich. Verbirgt
 * Schließen das Fenster (ADR 0025, app-rahmen/79), hält der Tray die App: Dann
 * gilt das nur noch mit der Einstellung „beenden“ (Ticket 80) oder ohne Tray (Ticket 81).
 */
export const quitsWhenAllClosed = (platform: PlatformId, hidesOnClose: boolean): boolean =>
  !hidesOnClose && platform !== 'darwin'

/**
 * Wer die App über das Dock aktiviert (macOS): ohne Fenster die Startseite, mit
 * nur verborgenen Fenstern das zuletzt benutzte (ADR 0025, Q11), sonst nichts.
 */
export function activateShows({ open, anyVisible }: { open: number; anyVisible: boolean }): 'start' | 'last' | 'none' {
  if (open === 0) return 'start'
  return anyVisible ? 'none' : 'last'
}

/** `activate` an die Fenster: Startseite, das zuletzt benutzte oder nichts (`activateShows`). */
export function showOnActivate(
  windows: Pick<AppWindows, 'showStartWindow' | 'bringAppToFront' | 'hasVisibleWindow'>,
  open: number
): void {
  const shows = activateShows({ open, anyVisible: windows.hasVisibleWindow() })
  if (shows === 'start') windows.showStartWindow()
  else if (shows === 'last') windows.bringAppToFront()
}
