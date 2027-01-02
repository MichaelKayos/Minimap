/** Die Kennung ist die lokale Session. Dateiverweise werden erst im Kern aufgelöst. */
import * as v from 'valibot'
import { sessionIdSchema } from '../../brands'
import { filledEntry } from '../../contract/values'
import { nativeEvent, nativeSnapshot, nativeRequest } from '../../sessions/native-session'
import { conversation } from '../../contract/native'
import { tool, identifier, runId, nativeRequestId, actionId, subject } from '../../sessions/native-values'
import { nativeMessage } from '../../sessions/native-provider'
import { COMMON_REASONS, CREDENTIAL_WORDS, defineOperation } from '../define-operation'

const session = sessionIdSchema
const number = v.pipe(v.number(), v.safeInteger(), v.minValue(0))
const reasons = {
  'not-found': COMMON_REASONS['not-found'],
  'folder-busy': 'conflict',
  'missing-folder': 'absent',
  'session-busy': 'conflict',
  'wrong-run': 'conflict',
  stale: 'conflict',
  unsupported: 'other',
  'permission-required': 'other',
  unavailable: 'other',
  'wrong-request': 'conflict',
  expired: 'other'
} as const
const common = { useCase: 'native-turns', needsApp: true, reasons } as const
const write = {
  ...common,
  access: 'control',
  effect: 'write',
  output: v.strictObject({ session, sequence: number })
} as const
const reference = v.strictObject({ path: filledEntry })
const message = {
  prompt: nativeMessage.prompt,
  references: v.optional(v.pipe(v.array(reference), v.maxLength(50)), [])
}
export const sessionsSend = defineOperation({
  ...write,
  id: 'sessions.send',
  input: v.strictObject({
    session,
    ...message,
    expectedSequence: v.optional(number),
    commandId: v.optional(identifier)
  }),
  description:
    'Send a read-only native turn. References are file paths in the session folder. expectedSequence rejects a changed conversation. Reuse commandId only for a retry. ' +
    CREDENTIAL_WORDS.trim()
})
export const sessionsSteer = defineOperation({
  ...write,
  id: 'sessions.steer',
  input: v.strictObject({ session, ...message, runId: v.optional(runId) }),
  description:
    'Add a message to the current native turn if supported. Supply runId to guard against a changed turn. ' +
    CREDENTIAL_WORDS.trim()
})
export const sessionsInterrupt = defineOperation({
  ...write,
  id: 'sessions.interrupt',
  input: v.strictObject({ session, runId: v.optional(runId) }),
  description: 'Interrupt the current native turn. Only its writer or the window can interrupt it.'
})
const decision = v.picklist(['approve', 'approve-session', 'deny', 'reply'])
const request = { requestId: nativeRequestId, actionId, subject }
const pending = v.strictObject({
  ...v.omit(nativeRequest, ['serverEntry', 'subject', 'files']).entries,
  subject: v.optional(subject),
  runId,
  availableDecisions: v.array(decision)
})
export const sessionsAnswer = defineOperation({
  ...write,
  id: 'sessions.answer',
  input: v.strictObject({ session, runId, ...request, decision, text: v.optional(subject) }),
  description:
    'Answer a pending native request once. Use its runId, requestId, actionId, subject and one of the available decisions. Only the window and external clients with control may answer.'
})
const event = v.strictObject({
  native: v.optional(nativeEvent),
  reset: v.optional(nativeSnapshot),
  request: v.optional(pending),
  tool: v.optional(v.pick(tool, ['actionId', 'action', 'status'])),
  sequence: number,
  kind: v.string(),
  text: v.optional(v.string()),
  runId: v.optional(runId)
})
export const sessionsTimeline = defineOperation({
  ...common,
  id: 'sessions.timeline',
  kind: 'stream',
  access: 'see',
  effect: 'read',
  input: v.strictObject({ session, after: v.optional(number, 0), details: v.optional(v.boolean()) }),
  snapshot: v.strictObject({
    replay: v.optional(v.union([conversation, v.strictObject({ events: v.array(nativeEvent) })])),
    phase: v.string(),
    events: v.array(event),
    pending: v.array(pending)
  }),
  change: event,
  description:
    'Watch native events. The details flag is reserved for the app window. The snapshot includes saved events after the supplied sequence.'
})

export const NATIVE_TURN_OPERATIONS = [
  sessionsSend,
  sessionsSteer,
  sessionsInterrupt,
  sessionsTimeline,
  sessionsAnswer
] as const
