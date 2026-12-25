import * as v from 'valibot'
import { inboxIdSchema } from './model'
import { profileIdSchema } from '../agent-profiles/model'
import { defaultQuietHours, quietHours } from './quiet-hours'

/** Die Reiter der Inbox; „Einstellungen“ führt seit app-rahmen/87 zur Seite Einstellungen und ist kein Reiter mehr. */
export const inboxTabs = ['messages', 'jobs', 'agents'] as const
export const inboxFilters = ['needs', 'unread', 'all', 'running', 'failed', 'later', 'halted', 'archive'] as const
const offset = v.pipe(v.number(), v.minValue(0), v.maxValue(1_000_000_000))
const ids = v.array(inboxIdSchema)
export const agentSymbols = ['◇', '□', '△', '○', '◆'] as const
export const agentAccents = ['neutral', 'teal', 'violet', 'stone', 'moss'] as const
const mark = v.object({ symbol: v.picklist(agentSymbols), accent: v.picklist(agentAccents) })
export type InboxMark = v.InferOutput<typeof mark>
const labelName = v.pipe(v.string(), v.trim(), v.nonEmpty(), v.maxLength(48))
const label = v.object({ name: labelName, accent: v.optional(v.picklist(agentAccents)) })
const labels = v.pipe(v.array(label), v.maxLength(20))
const saved = v.object({
  name: labelName,
  filter: v.picklist(inboxFilters),
  search: v.pipe(v.string(), v.maxLength(1000)),
  label: v.optional(labelName)
})
const savedViews = v.pipe(v.array(saved), v.maxLength(40))
const archiveDays = v.picklist([0, 30, 90, 180])
export type InboxLabel = v.InferOutput<typeof label>
export type SavedView = v.InferOutput<typeof saved>
const preference = v.object({
  // Ein gespeicherter Reiter „settings“ von vor app-rahmen/87 führt zu den Nachrichten, statt das Gedächtnis zu verwerfen.
  tab: v.fallback(v.picklist(inboxTabs), 'messages'),
  label: v.optional(labelName),
  overview: v.optional(v.boolean()),
  filter: v.nullable(v.picklist(inboxFilters)),
  search: v.pipe(v.string(), v.maxLength(1000)),
  selected: v.nullable(inboxIdSchema),
  action: v.nullable(v.pipe(v.string(), v.maxLength(256))),
  details: v.boolean(),
  marks: v.optional(v.record(profileIdSchema, mark)),
  muted: v.optional(ids),
  expanded: v.optional(v.array(v.picklist(['rights', 'chain', 'metadata']))),
  conversation: v.boolean(),
  compact: v.boolean(),
  width: v.pipe(v.number(), v.integer(), v.minValue(265), v.maxValue(420)),
  detailWidth: v.pipe(v.number(), v.integer(), v.minValue(260), v.maxValue(380)),
  listTop: offset,
  order: v.picklist(['activity', 'title'])
})
export const noticeKinds = ['question', 'decision', 'approval', 'failure', 'completed', 'message'] as const
export type NoticeKind = (typeof noticeKinds)[number]
// Ältere Fassungen prüfen genau diese Felder und verwerfen sonst das ganze Gedächtnis: Neues steht daneben, nicht darin.
const noticeOptions = v.object({ enabled: v.boolean(), kinds: v.array(v.picklist(noticeKinds)) })
export const inboxMemory = v.object({
  labels: v.optional(v.record(inboxIdSchema, labels)),
  saved: v.optional(savedViews),
  archiveDays: v.optional(archiveDays),
  notices: v.optional(noticeOptions),
  // Eine unlesbare Ruhezeit gilt als aus und verwirft nicht das übrige Gedächtnis.
  quiet: v.optional(v.fallback(quietHours, defaultQuietHours)),
  preferences: preference,
  seen: ids,
  pinned: ids,
  positions: v.record(inboxIdSchema, offset)
})
export type InboxMemory = v.InferOutput<typeof inboxMemory>
export type InboxPreferences = InboxMemory['preferences']
export type InboxFilter = (typeof inboxFilters)[number]
export const memoryChange = v.variant('kind', [
  v.object({ kind: v.literal('labels'), id: inboxIdSchema, labels }),
  v.object({ kind: v.literal('saved'), views: savedViews }),
  v.object({ kind: v.literal('archiveDays'), days: archiveDays }),
  v.object({ kind: v.literal('preferences'), value: preference }),
  v.object({ kind: v.literal('notices'), value: noticeOptions }),
  v.object({ kind: v.literal('quiet'), value: quietHours }),
  v.object({ kind: v.literal('position'), id: inboxIdSchema, value: offset }),
  v.object({ kind: v.literal('read'), ids, read: v.boolean() }),
  v.object({ kind: v.literal('pin'), id: inboxIdSchema, pinned: v.boolean() })
])
export type MemoryChange = v.InferOutput<typeof memoryChange>

export function initialMemory(): InboxMemory {
  return {
    preferences: {
      tab: 'messages',
      filter: null,
      search: '',
      selected: null,
      action: null,
      details: false,
      conversation: false,
      compact: false,
      width: 320,
      detailWidth: 300,
      listTop: 0,
      order: 'activity'
    },
    seen: [],
    pinned: [],
    positions: {}
  }
}

function withIds(source: string[], ids: string[], add: boolean): string[] {
  const set = new Set(source)
  for (const id of ids)
    if (add) set.add(id)
    else set.delete(id)
  return [...set]
}

export function changeMemory(memory: InboxMemory, change: MemoryChange): InboxMemory {
  switch (change.kind) {
    case 'labels':
      return { ...memory, labels: { ...memory.labels, [change.id]: change.labels } }
    case 'saved':
      return { ...memory, saved: change.views }
    case 'archiveDays':
      return { ...memory, archiveDays: change.days }
    case 'preferences':
      return { ...memory, preferences: change.value }
    case 'notices':
      return { ...memory, notices: change.value }
    case 'quiet':
      return { ...memory, quiet: change.value }
    case 'position':
      return { ...memory, positions: { ...memory.positions, [change.id]: change.value } }
    case 'pin':
      return { ...memory, pinned: withIds(memory.pinned, [change.id], change.pinned) }
    case 'read':
      return { ...memory, seen: withIds(memory.seen, change.ids, change.read) }
  }
}
