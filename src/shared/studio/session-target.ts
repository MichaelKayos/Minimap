import { promptReaderOf } from '../rename/prompt-screen'
import type { Session } from '../session'
import { sameTarget, targets } from '../provider-settings'
import type { ProviderTarget } from '../sessions/provider-target'

/** Nur der Hintergrundstart liefert die Session-ID und kann report_result mitgeben.
 * Der direkte Start liefert eine Shell-ID. Chat-Zustellung folgt mit Studio 23. */
export function supportsStudioStart(target: ProviderTarget): boolean {
  return sameTarget(target, targets.background)
}

/**
 * Vorhandene Terminals dürfen auch ohne Werkzeug über die Ergebnisdatei antworten. Den Verweis tippt Minimap, darum
 * muss es die Eingabe des Anbieters erkennen (sessions/94).
 */
export function receivesStudioFeedback(
  session: Partial<Pick<Session, 'kind' | 'providerId' | 'worktreeRemoved' | 'archived'>>
): boolean {
  return (
    session.kind !== 'native' && !!promptReaderOf(session.providerId) && !session.archived && !session.worktreeRemoved
  )
}
