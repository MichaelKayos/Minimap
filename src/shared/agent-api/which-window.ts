/**
 * Welches Fenster ein Aufruf meint (agenten-zugriff/05, Q11 und E6): ein genanntes Fenster, sonst das
 * zuletzt fokussierte der Umgebung des Aufrufers. Rein; die Liste der Fenster gibt der Hauptprozess.
 */
import type { WindowReference } from './view'

/** Ein offenes Fenster mit seiner Umgebung; `focusedAt` wächst mit jedem Fokus, 0: nie fokussiert. */
export interface WindowCandidate {
  windowId: string
  environment: string
  focusedAt: number
}

/** Kein Fenster der Umgebung, oder das genannte gehört zu einer anderen. */
type WhichWindowReason = 'no-window' | 'outside-scope'

export type WhichWindow = { window: WindowReference } | { reason: WhichWindowReason }

/**
 * | Angabe | Ergebnis |
 * | --- | --- |
 * | Kennung eines Fensters der Umgebung | dieses Fenster |
 * | Kennung eines Fensters einer anderen Umgebung | `outside-scope` |
 * | unbekannte Kennung | `no-window` |
 * | keine Kennung | das zuletzt fokussierte Fenster der Umgebung, bei Gleichstand das erste |
 * | keine Kennung, kein Fenster der Umgebung | `no-window` |
 */
export function whichWindow(
  environment: string,
  windows: readonly WindowCandidate[],
  requested?: string | undefined
): WhichWindow {
  if (requested !== undefined) {
    const named = windows.find((one) => one.windowId === requested)
    if (!named) return { reason: 'no-window' }
    if (named.environment !== environment) return { reason: 'outside-scope' }
    return { window: { kind: 'window', windowId: named.windowId } }
  }
  let best: WindowCandidate | undefined
  for (const one of windows) {
    if (one.environment === environment && (!best || one.focusedAt > best.focusedAt)) best = one
  }
  return best ? { window: { kind: 'window', windowId: best.windowId } } : { reason: 'no-window' }
}
