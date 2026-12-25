import { savedDiff } from '../../shared/sessions/native-diff'
import * as v from 'valibot'
import { transferState } from '../../shared/sessions/native-handoff'
import { savedDraft } from '../../shared/sessions/native-draft'
import { mailJob } from '../../shared/sessions/native-mail'
import { name } from '../../shared/contract/values'
import { parentLink } from '../../shared/sessions/native-team'
import { compactionLog } from '../../shared/sessions/native-compaction'
import { storedConversation } from '../../shared/contract/native'
import { cwd, identifier, nativeReason } from '../../shared/sessions/native-values'
import type { NativeReply } from './native-agent-provider'

export const nativeHistoryEntry = v.strictObject({
  omittedDiffs: v.optional(
    v.fallback(v.optional(v.array(v.pipe(v.number(), v.safeInteger(), v.minValue(0)))), undefined)
  ),
  verifiedDiffs: v.optional(v.fallback(v.optional(v.array(savedDiff)), undefined)),
  retainedThrough: v.optional(v.pipe(v.number(), v.safeInteger(), v.minValue(0))),
  mailTools: v.optional(v.literal(true)),
  /** Archiviert (native-agent-sessions/81); ohne Angabe oder bei ungültiger Angabe nicht. */
  archived: v.optional(v.fallback(v.optional(v.literal(true)), undefined)),
  mail: v.optional(v.fallback(v.optional(v.array(mailJob)), undefined)),
  kind: v.literal('native'),
  transfers: v.optional(transferState),
  environment: cwd,
  draft: v.optional(v.fallback(v.optional(savedDraft), undefined)),
  title: v.optional(name),
  parentLink: v.optional(parentLink),
  refusals: v.optional(v.array(v.strictObject({ commandId: identifier, reason: nativeReason }))),
  lastActivity: v.optional(v.number()),
  folder: v.optional(v.pipe(v.string(), v.nonEmpty(), v.maxLength(200))),
  cwd,
  conversation: storedConversation,
  /** Verdichtungen dieser Session mit Herkunft und Werten davor und danach (M15, Ticket 71). */
  // Ein unlesbares Protokoll fällt weg, statt das ganze Register unlesbar zu machen.
  compactions: v.optional(v.fallback(v.optional(compactionLog), undefined))
})
export type NativeEntry = v.InferOutput<typeof nativeHistoryEntry>

/** Ein vollständiger Stand pro Profil. Das Register bestätigt einen Checkpoint erst nach dem Speichern. */
export interface NativeHistory {
  load(): NativeReply<NativeEntry[]>
  replace(entries: NativeEntry[]): NativeReply<true>
}
