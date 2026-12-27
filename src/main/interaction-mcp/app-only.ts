/**
 * Was nur die App setzen darf (agent-driven-interactions/20): `answer: 'frame'` einer Custom-Seite lässt den Rahmen
 * statt des Gastes die Option wählen und gilt nur für Anlagen der App, etwa einen Studio-Stand zur Entscheidung.
 * Vom Agenten über das Gateway ist es `unsupported`, in `create_interaction` und `update_interaction` gleich.
 */
import type { InteractionRequest } from '../../shared/interactions/mcp'
import { refuse, type Refusal } from '../../shared/interactions/reasons'
import { isRecord } from '../../shared/util/as-object'

export function agentRefusal(request: InteractionRequest): Refusal<'unsupported'> | undefined {
  if (request.tool !== 'create_interaction' && request.tool !== 'update_interaction') return undefined
  const { content } = request.input
  const custom = isRecord(content) && content['type'] === 'custom'
  return custom && 'answer' in content ? refuse('unsupported', '/content/answer') : undefined
}
