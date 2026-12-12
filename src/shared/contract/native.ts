import * as v from 'valibot'
import {
  nativeAnswer,
  nativeCapabilities,
  nativeConnection,
  nativeInterrupt,
  nativeMessage
} from '../sessions/native-provider'
import { nativeReview } from '../sessions/native-review'
import { nativeEvent, nativeSnapshot } from '../sessions/native-session'
import {
  identifier,
  nativeReason,
  options,
  providerId,
  sequence,
  nativeSessionId as sessionId
} from '../sessions/native-values'
import { sessionList } from './sessions'
import { name } from './values'
import { attachments, skillId } from '../sessions/native-context'
import { filledEntry } from './values'
import { event, message, none, request } from './define'

function reply<S extends v.GenericSchema>(value: S) {
  return v.union([v.strictObject({ value }), v.strictObject({ reason: nativeReason })])
}

const events = v.pipe(
  v.array(nativeEvent),
  v.check((items) =>
    items.every((item, index) => {
      const previous = items[index - 1]
      return (
        previous === undefined || (item.sessionId === previous.sessionId && item.sequence === previous.sequence + 1)
      )
    })
  )
)
const history = v.array(
  v.strictObject({
    commandId: identifier,
    prompt: nativeMessage.prompt,
    references: v.optional(nativeMessage.references),
    events
  })
)
export const conversation = v.strictObject({ snapshot: nativeSnapshot, history })
const current = reply(conversation)
const accepted = reply(v.literal(true))
const access = { in: providerId, out: nativeConnection }
// Der Arbeitsordner, das Konto und die Thread-Bindung kommen aus dem Hauptprozess.
const draft = v.strictObject({ sessionId, commandId: identifier, options, attachments, ...nativeMessage })

export type NativeDraft = v.InferOutput<typeof draft>

export const native = {
  connection: request('native.connection', { ...access, reads: true }),
  signIn: request('native.sign-in', access),
  cancelSignIn: request('native.cancel-sign-in', access),
  signOut: request('native.sign-out', access),
  capabilities: request('native.capabilities', { in: providerId, out: reply(nativeCapabilities), reads: true }),
  overview: request('native.overview', { in: none, out: sessionList, reads: true }),
  overviewChanged: event('native.overview-changed', sessionList),
  rename: request('native.rename', { in: v.strictObject({ sessionId, name }), out: accepted }),
  files: request('native.files', { in: sessionId, out: reply(v.array(filledEntry)), reads: true }),
  skills: request('native.skills', { in: sessionId, out: reply(v.array(skillId)), reads: true }),
  list: request('native.list', { in: none, out: reply(v.array(nativeSnapshot)), reads: true }),
  folders: request('native.folders', {
    in: none,
    out: reply(v.array(v.strictObject({ key: identifier, path: v.string(), busy: v.boolean() }))),
    reads: true
  }),
  open: request('native.open', {
    in: v.union([providerId, v.strictObject({ providerId, folder: identifier })]),
    out: current
  }),
  resume: request('native.resume', { in: sessionId, out: current }),
  start: request('native.start', { in: draft, out: current }),
  interrupt: request('native.interrupt', { in: nativeInterrupt, out: accepted }),
  answer: request('native.answer', { in: nativeAnswer, out: accepted }),
  close: request('native.close', { in: sessionId, out: accepted }),
  review: request('native.review', {
    in: v.strictObject({ sessionId, sequence }),
    out: reply(nativeReview),
    reads: true
  }),
  snapshot: request('native.snapshot', { in: sessionId, out: current, reads: true }),
  replay: request('native.replay', {
    in: v.strictObject({ sessionId, after: sequence }),
    out: reply(v.union([conversation, v.strictObject({ events })])),
    reads: true
  }),
  unsubscribe: message('native.unsubscribe', { in: sessionId, reads: true }),
  resynced: event('native.resynced', nativeSnapshot, { key: 'sessionId' }),
  updated: event('native.updated', nativeEvent, { key: 'sessionId' })
}
