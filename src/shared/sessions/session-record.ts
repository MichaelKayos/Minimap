/**
 * Dauerhafter Eintrag einer Session. Die Kennung bleibt auch bei einem Wechsel der Anbieterkennung erhalten.
 * Ein unbekannter Stand ist weder eine Freigabe noch ein Ende.
 *
 * Eine neuere Fassung schreibt vielleicht Felder und Wörter, die diese nicht kennt (sessions/102). Ein Feld mehr macht
 * die Zeile nicht ungültig: Hier fehlt es, und `withUnknown` setzt es beim Schreiben wieder dazu. Ein unbekanntes Wort
 * oder ein kaputter Wert macht sie unlesbar; was dann gilt, steht in `src/main/sessions/unread-records.ts`.
 */
import * as v from 'valibot'
import { starterIds } from '../agent-api/caller'
import { sessionIdSchema } from '../brands'
import { asObject } from '../util/as-object'
import { cwd, identifier, sequence } from './native-values'

export const sessionKind = v.picklist(['native', 'terminal', 'shell'])
export const sessionActivity = v.picklist(['running', 'needs-you', 'free', 'unknown'])
export const sessionLifecycle = v.picklist(['starting', 'live', 'detached', 'ended', 'lost', 'unreconciled', 'unclear'])
const sessionEndReason = v.picklist(['exited', 'closed', 'stopped', 'failed', 'connection-lost', 'core-ended'])
/** Ein Zeitpunkt in ganzen Millisekunden. Die Änderungszeit einer Datei hat Nachkommastellen, auch in schon gespeicherten Zeilen. */
const moment = v.pipe(v.number(), v.transform(Math.trunc), sequence)

const writerSchema = v.object({ fence: sequence, by: identifier })
const sessionRecord = v.object({
  id: sessionIdSchema,
  kind: sessionKind,
  backend: v.object({
    provider: identifier,
    account: v.optional(identifier),
    attachId: v.optional(identifier),
    catalogueId: v.optional(sessionIdSchema),
    handles: v.pipe(v.array(sessionIdSchema), v.nonEmpty()),
    terminalId: v.optional(identifier)
  }),
  place: v.object({ environment: cwd, cwd, worktree: v.optional(cwd) }),
  origin: v.object({
    starter: v.optional(v.picklist(starterIds)),
    starterRef: v.optional(v.pipe(v.string(), v.nonEmpty(), v.maxLength(4096))),
    userWritten: v.optional(v.boolean()),
    singleTurn: v.optional(v.picklist(['inbox', 'autopilot', 'assistant', 'thought', 'review', 'commit', 'routine'])),
    /** Erst nach dem dauerhaften zweiten Beleg darf die Nachricht zum Anbieter. */
    composer: v.optional(identifier),
    composerRevision: v.optional(identifier),
    firstTurn: v.optional(v.picklist(['prepared', 'sent'])),
    catalogStart: v.optional(v.boolean()),
    request: v.optional(identifier),
    startedFrom: v.optional(sessionIdSchema),
    automatic: v.optional(v.boolean()),
    parent: v.optional(sessionIdSchema),
    agent: v.optional(identifier),
    epics: v.optional(v.array(identifier)),
    source: v.optional(v.picklist(['app', 'cli', 'vscode']))
  }),
  /**
   * Hat Minimap die Session gestartet (sessions/104)? Es bleibt nach dem Ende. `false`: Sie stand nur in der Liste des
   * Anbieters. Es fehlt: Die Zeile ist älter als das Feld, niemand weiß es; dann zählt sie als eigene.
   */
  own: v.optional(v.boolean()),
  title: v.string(),
  createdAt: moment,
  updatedAt: moment,
  seq: sequence,
  holder: v.picklist(['core', 'external']),
  lifecycle: sessionLifecycle,
  reason: v.optional(sessionEndReason),
  activity: sessionActivity,
  source: v.picklist(['harness', 'provider-poll']),
  fence: sequence,
  writer: v.nullable(writerSchema),
  observers: v.array(identifier)
})
export type SessionRecord = v.InferOutput<typeof sessionRecord>
export type SessionEndReason = v.InferOutput<typeof sessionEndReason>

/** Die eine Zeile, oder `undefined`, wenn sie nicht lesbar ist. */
export function readSessionRecord(row: unknown): SessionRecord | undefined {
  const parsed = v.safeParse(sessionRecord, row)
  if (!parsed.success) return undefined
  const record = parsed.output
  if (record.writer && record.writer.fence !== record.fence) return undefined
  return record.lifecycle === 'ended' && !record.reason ? undefined : record
}

/** Jeder Eintrag wird unabhängig geprüft, damit eine kaputte Zeile keine andere verdrängt. */
export const readSessionRecords = (rows: unknown): SessionRecord[] =>
  Array.isArray(rows) ? rows.flatMap((row) => readSessionRecord(row) ?? []) : []

/** Die Felder von `stored`, die `known` nicht nennt. */
const unknownIn = (stored: unknown, known: object): Record<string, unknown> =>
  Object.fromEntries(Object.entries(asObject(stored)).filter(([key]) => !Object.hasOwn(known, key)))

/** Was die Datei über den Schreiber mehr sagt, gilt nur, solange es derselbe ist. */
function writerWithUnknown(stored: unknown, writer: SessionRecord['writer']): SessionRecord['writer'] {
  const before = asObject(stored)
  if (!writer || before['fence'] !== writer.fence || before['by'] !== writer.by) return writer
  return { ...writer, ...unknownIn(before, writerSchema.entries) }
}

/** `row`, wie es in die Datei geht: mit den Feldern, die `stored` dort trägt und diese Fassung nicht kennt, je Ebene. */
export function withUnknown(stored: unknown, row: SessionRecord): SessionRecord {
  const { entries } = sessionRecord
  const before = asObject(stored)
  return {
    ...row,
    ...unknownIn(before, entries),
    backend: { ...row.backend, ...unknownIn(before['backend'], entries.backend.entries) },
    place: { ...row.place, ...unknownIn(before['place'], entries.place.entries) },
    origin: { ...row.origin, ...unknownIn(before['origin'], entries.origin.entries) },
    writer: writerWithUnknown(before['writer'], row.writer)
  }
}
