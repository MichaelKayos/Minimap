import * as v from 'valibot'
import { filledEntry, MAX_PROMPT } from '../contract/values'
import { attachmentName, contents, skillId } from './native-context'
import { lastRun } from './native-session'
import {
  accountId,
  actionId,
  config,
  cwd,
  identifier,
  nativeReason,
  profile,
  nativeRequestId as requestId,
  runId,
  sequence,
  nativeSessionId as sessionId,
  subject,
  threadId
} from './native-values'

export const nativeConnection = v.variant('state', [
  v.strictObject({ state: v.literal('ready'), subscription: v.literal(true), accountId }),
  v.strictObject({
    state: v.picklist(['missing', 'sign-in-required', 'unavailable', 'incompatible', 'signing-in']),
    subscription: v.literal(false),
    reason: nativeReason
  })
])
export type NativeConnection = v.InferOutput<typeof nativeConnection>

const feature = v.picklist([
  'stream',
  'no-tools',
  'interrupt',
  'steer',
  'history',
  'resume',
  'skills',
  'references',
  'attachments',
  'sandbox',
  'workspace-write',
  'bypass',
  'file-approval',
  'command-approval',
  'diff',
  'output',
  'exit-code',
  // Werkzeuge für Arbeitsstände im laufenden Auftrag (M15, Ticket 66); fehlt der Nachweis, bleibt der Textweg.
  'work-context-tools',
  // Native Verdichtung (M15, Ticket 71): Beobachtung, Auftrag und korrelierter Abschluss getrennt nachgewiesen.
  'compaction-observe',
  'compaction-request',
  'compaction-completion'
])
const model = v.pipe(
  v.strictObject({
    id: identifier,
    efforts: v.array(identifier),
    defaultEffort: v.nullable(identifier),
    images: v.optional(v.boolean())
  }),
  v.check((item) => item.defaultEffort === null || item.efforts.includes(item.defaultEffort))
)
export const nativeCapabilities = v.strictObject({
  version: identifier,
  models: v.array(model),
  profiles: v.array(profile),
  features: v.partial(
    v.strictObject(v.entriesFromList(feature.options, v.picklist(['confirmed', 'unconfirmed', 'unsupported'])))
  )
})
export type NativeCapabilities = v.InferOutput<typeof nativeCapabilities>

// Eine ausdrücklich ausgeschlossene Shell braucht keine Befehlsfreigabe.
// Fehlende oder ungeklärte Angaben genügen dagegen nicht.
export function permittedNativeProfiles({ profiles, features }: NativeCapabilities) {
  if (features.stream !== 'confirmed') return []
  const sandbox = features.sandbox === 'confirmed'
  const commands = features['command-approval']
  return profiles.filter((item) => {
    if (item === 'read-only') return sandbox || features['no-tools'] === 'confirmed'
    if (!sandbox || features['no-tools'] === 'confirmed') return false
    if (item === 'workspace') return features['workspace-write'] === 'confirmed'
    if (item === 'bypass') return features.bypass === 'confirmed'
    return features['file-approval'] === 'confirmed' && (commands === 'confirmed' || commands === 'unsupported')
  })
}

export const nativeOpen = v.strictObject({ sessionId, accountId, cwd })
export type NativeOpen = v.InferOutput<typeof nativeOpen>
export const nativeResume = v.strictObject({ ...nativeOpen.entries, threadId, sequence, lastRun })
export type NativeResume = v.InferOutput<typeof nativeResume>

const line = v.pipe(v.number(), v.safeInteger(), v.minValue(1))
const reference = v.variant('kind', [
  v.strictObject({ kind: v.literal('file'), entry: filledEntry, version: v.optional(identifier) }),
  v.strictObject({ kind: v.literal('lines'), entry: filledEntry, from: line, to: line }),
  v.strictObject({ kind: v.literal('quote'), text: subject }),
  v.strictObject({
    kind: v.literal('review-line'),
    sequence,
    entry: filledEntry,
    side: v.picklist(['source', 'diff']),
    version: identifier,
    line,
    text: v.pipe(v.string(), v.maxLength(4096))
  }),
  v.strictObject({ kind: v.literal('attachment'), name: attachmentName }),
  v.strictObject({ kind: v.literal('skill'), id: skillId, version: v.optional(identifier) })
])
export const nativeMessage = {
  prompt: v.pipe(v.string(), v.nonEmpty(), v.maxLength(MAX_PROMPT)),
  references: v.pipe(
    v.array(reference),
    v.maxLength(50),
    v.check((items) => items.every((item) => item.kind !== 'lines' || item.from <= item.to))
  )
}
export const nativeInterrupt = v.strictObject({ sessionId, runId })
export type NativeInterrupt = v.InferOutput<typeof nativeInterrupt>
export const nativeSteer = v.strictObject({
  ...nativeInterrupt.entries,
  text: v.pipe(
    nativeMessage.prompt,
    v.check((text) => !!text.trim())
  )
})
export type NativeSteer = v.InferOutput<typeof nativeSteer>
export const nativeStart = v.strictObject({ ...nativeInterrupt.entries, config, contents, ...nativeMessage })
export type NativeStart = v.InferOutput<typeof nativeStart>

const target = { ...nativeInterrupt.entries, requestId, actionId, subject }
export const nativeAnswer = v.variant('decision', [
  v.strictObject({ ...target, decision: v.picklist(['approve', 'deny']) }),
  v.strictObject({ ...target, decision: v.literal('reply'), text: subject })
])
export type NativeAnswer = v.InferOutput<typeof nativeAnswer>
