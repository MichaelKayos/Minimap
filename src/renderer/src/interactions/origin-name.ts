/**
 * Wie die Herkunft einer Frage heißt (agent-driven-interactions/04 und 07): der Titel ihrer Session. Codex im Terminal
 * führt Minimap nicht in der Liste der Sessions: Es kennt nur die Kennung seines Terminals, nicht das Gespräch in der
 * CLI. Dann steht der Anbieter da, auch nach einem Neustart (agenten-zugriff/10).
 */
import type { Messages } from '../../../shared/i18n'
import type { FrameItem } from '../../../shared/interactions/frame'
import { targets } from '../../../shared/provider-settings'
import type { Session } from '../../../shared/session'
import { titleOf } from '../sessions/status'

export function originNameOf(
  item: Pick<FrameItem, 'principal'>,
  session: Session | undefined,
  words: Pick<Messages, 'interactions' | 'providerSettings'>
): string {
  if (session) return titleOf(session)
  return item.principal === targets.chat.instanceId ? words.providerSettings.codex : words.interactions.unknownSession
}
