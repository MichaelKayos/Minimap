import * as v from 'valibot'
import type { NativeStart } from '../../../shared/sessions/native-provider'
import {
  MAIL_TOOL_NAMES,
  mailToolDescriptions,
  mailToolInputs,
  mailToolSchemas
} from '../../../shared/sessions/mail-tools'
import { identifier } from '../../../shared/sessions/native-values'
import type { MailToolAction, MailToolHandler } from '../../ports/native-agent-provider'
import type { Rpc } from './rpc'

const call = v.variant('tool', [
  v.object({ tool: v.literal('minimap_sessions'), arguments: mailToolInputs.minimap_sessions }),
  v.object({ tool: v.literal('minimap_status'), arguments: mailToolInputs.minimap_status }),
  v.object({ tool: v.literal('minimap_send'), arguments: mailToolInputs.minimap_send })
])
const identity = v.object({ callId: identifier, namespace: v.nullish(v.null()) })

// Codex 0.175.0, app-server generate-json-schema --experimental.
export const mailTools = MAIL_TOOL_NAMES.map((name) => ({
  type: 'function',
  name,
  description: mailToolDescriptions[name],
  inputSchema: mailToolSchemas[name]
}))

function actionFor(value: v.InferOutput<typeof call>): MailToolAction {
  if (value.tool === 'minimap_sessions') return { kind: 'list' }
  if (value.tool === 'minimap_status') return { kind: 'status', id: value.arguments.id }
  return { kind: 'send', ...value.arguments }
}

// Gespräch und Lauf kommen ausschließlich aus der bestätigten Bindung in createTurn.
export function mailRequests(input: NativeStart, rpc: Rpc, handler?: MailToolHandler) {
  const seen = new Set<string>()
  return async (id: string | number, params: unknown) => {
    const request = v.safeParse(call, params)
    if (!handler || !request.success || !v.is(identity, params) || seen.has(params.callId)) {
      rpc.reject(id)
      return
    }
    const { callId } = params
    seen.add(callId)
    const { sessionId, runId } = input
    const action = actionFor(request.output)
    try {
      const reply = await handler({ sessionId, runId, callId, action })
      const success = 'value' in reply
      const text = success ? reply.value : reply.reason
      rpc.send({ id, result: { success, contentItems: [{ type: 'inputText', text }] } })
    } catch {
      rpc.send({ id, result: { success: false, errorMessage: 'failed' } })
    }
  }
}
