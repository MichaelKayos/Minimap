/**
 * Tagesplanung und Auftragsrahmen (Ticket 43) als Frage im Rahmen, wie der Hauptprozess sie gibt (`frameItemOf`):
 * Baustein, Frage und Baum aus den Fixtures, auf Wunsch mit lokalen Werten.
 */
import budget from '@fixtures/agent-driven-interactions/quick/budget.json'
import scope from '@fixtures/agent-driven-interactions/quick/scope.json'
import type { SessionId } from '@src/shared/brands'
import type { FrameItem } from '@src/shared/interactions/frame'
import type { ComposeValues } from '@src/shared/interactions/quick/compose-tree'
import { quickFrameOf } from '@src/shared/interactions/quick/read'
import { sid } from '@tests/fakes/session-id'

export function planItem(
  block: 'budget' | 'scope',
  values?: ComposeValues,
  sessionId: SessionId = sid('s1')
): FrameItem {
  const content = block === 'budget' ? budget.example.content : scope.example.content
  const frame = quickFrameOf(content)!
  return {
    interactionId: `i-${block}`,
    version: 1,
    sessionId,
    state: 'pending',
    block,
    ...(block === 'scope' && { title: scope.example.content.subject }),
    question: frame.question,
    compose: frame.compose!,
    ...(values && { values })
  }
}
