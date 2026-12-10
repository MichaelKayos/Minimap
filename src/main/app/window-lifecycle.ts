/**
 * Was die App tut, wenn ihr letztes Fenster zugeht oder man sie über das Dock
 * erneut öffnet. Die Entscheidungen sind rein; `compose.ts` hängt sie an die Hülle.
 */
import type { PlatformId } from '../ports/host-platform'

/** Auf macOS bleibt die App ohne Fenster im Dock, sonst beendet sie sich. */
export const quitsWhenAllClosed = (platform: PlatformId): boolean => platform !== 'darwin'

/** Wer die App ohne Fenster erneut aktiviert (macOS), bekommt die Startseite. */
export const showsStartOnActivate = (openWindows: number): boolean => openWindows === 0
