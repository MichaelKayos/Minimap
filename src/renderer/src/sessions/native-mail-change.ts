import type { SessionId } from '../../../shared/brands'
import type { MailState } from '../../../shared/sessions/native-mail'

/** Was das Feld der Post mit einem neuen Stand des Kerns tut (architecture/135). */
type MailChange = { kind: 'ignore' } | { kind: 'reload' } | { kind: 'adopt'; state: MailState | undefined }

/**
 * Ein neuer Stand für eine andere Session oder vor der Bereitschaft zählt nicht. Lädt das Feld gerade oder ist es
 * offen, liest es neu, mit der Liste der Sessions; sonst übernimmt es den Stand (ohne, wenn der Kern einen Grund nennt).
 */
export function mailChange(
  change: { sessionId: SessionId; mail: { value: MailState } | { reason: string } },
  here: { sessionId: SessionId; ready: boolean; open: boolean }
): MailChange {
  if (change.sessionId !== here.sessionId || !here.ready) return { kind: 'ignore' }
  if (here.open) return { kind: 'reload' }
  return { kind: 'adopt', state: 'value' in change.mail ? change.mail.value : undefined }
}
