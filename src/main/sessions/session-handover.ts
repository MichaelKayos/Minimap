/**
 * „In neuem Chat fortsetzen“ aus einer Session, in die Minimap nicht schreibt (remote-control/07): liest ihren Verlauf
 * und setzt die erste Nachricht des neuen Chats zusammen. Kennt kein Fenster: Die Leseansicht ruft es über
 * `sessions.handover`, das Handy ruft es direkt (remote-control/11). Die Vorlage wird nur gelesen; diese Funktion hat
 * nichts, womit sie sie fortsetzen, beenden oder anschreiben könnte.
 */
import type { AbsolutePath } from '../../shared/brands'
import type { SessionHandoverReply, SessionHandoverRequest } from '../../shared/contract/session-handover'
import { composeHandover } from '../../shared/prompts/handover'
import type { PromptTextOf } from '../../shared/prompts/text-of'
import { handoverMaterial } from '../../shared/sessions/session-handover'
import { historyInEnvironment, type HistoryDependencies } from './session-history'

/** Der Text der ersten Nachricht, sonst der Grund. Ohne gewählten Teil bleibt der Verlauf ungelesen. */
export async function sessionHandover(
  deps: HistoryDependencies & { promptText: PromptTextOf },
  environmentPath: AbsolutePath,
  { sessionId, prompt, parts }: SessionHandoverRequest
): Promise<SessionHandoverReply> {
  const wanted = parts.ask || parts.latest || parts.files
  // Fremde Umgebung, fehlendes und unlesbares Transkript: für den Nutzer derselbe Grund.
  const read = wanted && (await historyInEnvironment(deps, environmentPath, sessionId).catch(() => undefined))
  const history = read && 'value' in read ? read.value : []
  if (wanted && !history.length) return { reason: 'no-history' }
  return composeHandover(prompt, parts, handoverMaterial(history), deps.promptText)
}
