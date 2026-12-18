import * as v from 'valibot'
import { sessionIdSchema } from '../brands'
import { turnFailureReasonSchema } from '../agent-provider'

export const identifier = v.pipe(v.string(), v.nonEmpty(), v.maxLength(200))
export const nativeSessionId = v.pipe(sessionIdSchema, v.uuid())
export const runId = v.pipe(identifier, v.brand('NativeRunId'))
export const nativeRequestId = v.pipe(identifier, v.brand('NativeRequestId'))
export const actionId = v.pipe(identifier, v.brand('NativeActionId'))
export const sequence = v.pipe(v.number(), v.safeInteger(), v.minValue(0))
export const providerId = v.pipe(identifier, v.brand('NativeProviderId'))
export const accountId = v.pipe(identifier, v.brand('NativeAccountId'))
export const threadId = v.pipe(identifier, v.brand('NativeThreadId'))
export const subject = v.pipe(v.string(), v.nonEmpty(), v.maxLength(4096))
export const cwd = v.pipe(subject, v.regex(/^(?:[A-Za-z]:[\\/]|\/|\\\\)/), v.brand('AbsolutePath'))
export const profile = v.picklist(['read-only', 'approval', 'workspace', 'bypass'])
export type NativeProfile = v.InferOutput<typeof profile>
/** Ändert ohne Einzelfreigabe: gilt nur für den gewählten Auftrag, nie für gespeicherte oder wartende Entwürfe. */
export function isUnattended(item: NativeProfile): item is 'workspace' | 'bypass' {
  return item === 'workspace' || item === 'bypass'
}
// Die Shell bleibt eine eigene Wahl innerhalb der Einzelfreigabe.
export const options = v.strictObject({
  model: identifier,
  effort: v.nullable(identifier),
  profile,
  shell: v.optional(v.literal(true))
})
// Ein nicht bestätigter Aufwand steht als null im Lauf, auch bei einer Vorgabe im Entwurf.
export const config = v.strictObject({ ...options.entries, cwd })
export const nativeReason = v.picklist([
  ...turnFailureReasonSchema.options,
  'incompatible',
  'not-entitled',
  'expired',
  'revoked',
  'missing-folder',
  'folder-busy',
  'connection-lost',
  'unsupported',
  'busy',
  'wrong-account',
  'wrong-request',
  'wrong-run',
  'wrong-session',
  'corrupt',
  'unsupported-version',
  'storage',
  'missing',
  'unavailable',
  'invalid'
])
export type NativeReason = v.InferOutput<typeof nativeReason>

export const tool = v.strictObject({
  actionId,
  observedAt: v.optional(sequence),
  durationMs: v.optional(sequence),
  exploration: v.optional(v.picklist(['read', 'search'])),
  previewPath: v.optional(subject),
  action: v.picklist(['command', 'file', 'read', 'other']),
  target: v.optional(subject),
  cwd: v.optional(cwd),
  change: v.optional(v.picklist(['renamed', 'deleted'])),
  status: v.picklist(['running', 'declined', 'completed', 'failed', 'unknown', 'skipped', 'interrupted']),
  output: v.optional(v.strictObject({ text: v.pipe(v.string(), v.maxLength(65536)), truncated: v.boolean() })),
  exitCode: v.optional(v.pipe(v.number(), v.safeInteger())),
  provenance: v.picklist(['proposal', 'provider', 'observed', 'unknown']),
  diff: v.optional(
    v.strictObject({
      base: v.nullable(subject),
      coverage: v.picklist(['complete', 'partial', 'unknown']),
      text: v.pipe(v.string(), v.maxLength(262144))
    })
  )
})
