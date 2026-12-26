/**
 * Die Inbox auf dem Handy (remote-control/80): was der Rechner schickt, was er annimmt. Zeiten sind Dauern, denn die Uhr
 * des Handys kann anders gehen.
 */
import * as v from 'valibot'
import {
  inboxContact,
  inboxGlance,
  inboxMessageView,
  inboxMove,
  inboxOrder,
  inboxRefusals,
  type InboxGlance
} from '../inbox-view'

const uuid = v.pipe(v.string(), v.uuid())
const ago = v.pipe(v.number(), v.minValue(0))
const { updatedAt: _updatedAt, ...glance } = inboxGlance.entries

export const remoteInboxRow = v.object({
  ...glance,
  /** Name des offenen Projekts. */
  project: v.string(),
  /** So lange liegt die letzte Nachricht zurück. */
  quietMs: ago
})
export type RemoteInboxRow = v.InferOutput<typeof remoteInboxRow>

export const remoteInboxList = v.object({
  rows: v.array(remoteInboxRow),
  /** Je offenem Projekt (`RemoteProject`), an wen eine neue Unterhaltung gehen kann; ohne `contacts` ließ sich die Inbox nicht lesen. */
  projects: v.array(v.object({ id: v.string(), name: v.string(), contacts: v.optional(v.array(inboxContact)) }))
})
export type RemoteInboxList = v.InferOutput<typeof remoteInboxList>

const { at: _at, ...message } = inboxMessageView.entries
const remoteInboxChat = v.object({
  row: remoteInboxRow,
  messages: v.array(v.object({ ...message, agoMs: ago })),
  /** So viele ältere stehen nur am Rechner. */
  earlier: v.number(),
  orders: v.array(inboxOrder),
  contacts: v.array(inboxContact)
})
export type RemoteInboxChat = v.InferOutput<typeof remoteInboxChat>
export const remoteInboxAnswer = v.union([remoteInboxChat, v.object({ reason: v.literal('unavailable') })])
export type RemoteInboxAnswer = v.InferOutput<typeof remoteInboxAnswer>

/** `request`: dieselbe Kennung, derselbe Auftrag. `project` nur für eine neue Unterhaltung. */
export const remoteInboxOrder = v.strictObject({ request: uuid, project: v.optional(uuid), move: inboxMove })
export type RemoteInboxOrder = v.InferOutput<typeof remoteInboxOrder>
/** Ohne `reason` ist es getan; `chat` nennt die Unterhaltung. */
export const remoteInboxDone = v.object({
  chat: v.optional(v.string()),
  reason: v.optional(v.picklist([...inboxRefusals, 'unavailable']))
})
export type RemoteInboxDone = v.InferOutput<typeof remoteInboxDone>

/** Eine Zeile mit der Dauer seit ihrer letzten Nachricht statt des Zeitpunkts. */
export function inboxRow({ updatedAt, ...row }: InboxGlance, project: string, now: number): RemoteInboxRow {
  return { ...row, project, quietMs: Math.max(0, now - updatedAt) }
}
