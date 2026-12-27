/**
 * Die Versionshistorie einer Interaktion (agent-driven-interactions/17, Q19, Q34, Q91): je Inhaltsfassung ein
 * unveränderlicher Schnappschuss von Inhalt, Titel, Hauptaktion und Nutzschema mit dem Zeitpunkt, an dem der
 * Speicher sie zuerst sah. Eine Wiederherstellung aus dem Verlauf ist eine neue Fassung mit `restoredFrom`.
 *
 * Begrenzt nach Zahl (`MAX_VERSIONS`) und Größe (`MAX_HISTORY_LENGTH`): Die Datei der Umgebung wird bei jedem
 * Schreiben ganz neu geschrieben. Die gezeigte Fassung bleibt immer, ältere fallen zuerst weg.
 */
import * as v from 'valibot'
import { readAnswerSchema, type AnswerSchema } from './answer-schema'
import { jsonLength } from './canonical-json'
import { counterSchema } from './ids'
import { isOpen, MAIN_ACTION_MAX, readContent, reviseInteraction, type Content, type Interaction } from './interaction'
import { refuse, type Refusal } from './reasons'

/** So viele Fassungen merkt eine Interaktion höchstens. */
const MAX_VERSIONS = 20
/** So viele Zeichen JSON hält die Historie einer Interaktion höchstens; die gezeigte Fassung zählt immer. */
const MAX_HISTORY_LENGTH = 1_000_000

export interface StoredVersion {
  version: number
  content: Content
  title?: string
  mainAction?: string
  schema?: AnswerSchema
  /** Die Fassung, aus der diese wiederhergestellt wurde; fehlt bei einer Fassung des Agenten. */
  restoredFrom?: number
  /** Wann der Speicher die Fassung zuerst sah, in ms seit der Epoche. */
  savedAt: number
}

const text = (max: number) => v.pipe(v.string(), v.nonEmpty(), v.maxLength(max), v.regex(/\S/))

const versionFrame = v.strictObject({
  version: counterSchema,
  content: v.unknown(),
  title: v.exactOptional(text(200)),
  mainAction: v.exactOptional(text(MAIN_ACTION_MAX)),
  schema: v.exactOptional(v.unknown()),
  restoredFrom: v.exactOptional(counterSchema),
  savedAt: v.pipe(v.number(), v.safeInteger(), v.minValue(0))
})

/** Eine gespeicherte Fassung, geprüft wie bei der Anlage; `undefined`, wenn ein Teil nicht passt. */
export function readStoredVersion(raw: unknown): StoredVersion | undefined {
  const frame = v.safeParse(versionFrame, raw)
  if (!frame.success) return undefined
  const { content: rawContent, schema: rawSchema, ...rest } = frame.output
  const read = readContent(rawContent)
  if (!('content' in read)) return undefined
  const schema = rawSchema === undefined ? undefined : readAnswerSchema(rawSchema)
  if (schema && 'reason' in schema) return undefined
  return { ...rest, content: read.content, ...(schema && { schema }) }
}

/** Der Schnappschuss der gezeigten Fassung einer Interaktion. */
function versionOf(interaction: Interaction, savedAt: number): StoredVersion {
  const { version, content, title, mainAction, schema, restoredFrom } = interaction
  return {
    version,
    content,
    ...(title !== undefined && { title }),
    ...(mainAction !== undefined && { mainAction }),
    ...(schema && { schema }),
    ...(restoredFrom !== undefined && { restoredFrom }),
    savedAt
  }
}

/** Die Historie in den Grenzen: neueste zuletzt, die letzte bleibt immer. */
export function boundedVersions(versions: readonly StoredVersion[]): StoredVersion[] {
  const kept: StoredVersion[] = []
  let length = 0
  for (const item of [...versions].reverse()) {
    length += jsonLength(item)
    if (kept.length > 0 && (kept.length >= MAX_VERSIONS || length > MAX_HISTORY_LENGTH)) break
    kept.unshift(item)
  }
  return kept
}

/** Die Historie mit der gezeigten Fassung der Interaktion; eine schon bekannte Fassung bleibt, wie sie war. */
export function withVersion(
  versions: readonly StoredVersion[],
  interaction: Interaction,
  savedAt: number
): StoredVersion[] {
  if (versions.some((item) => item.version === interaction.version)) return [...versions]
  return boundedVersions([...versions, versionOf(interaction, savedAt)])
}

/**
 * Stellt eine frühere Fassung als neuen Stand her (Q34, bedienung.md „Wiederherstellung aus dem Verlauf erzeugt eine
 * neue Fassung“): Inhalt, Titel, Hauptaktion und Nutzschema genau wie damals, Fassung und Revision plus eins.
 * `expected` ist die Fassung, die der Nutzer sah; eine inzwischen neuere ist `conflict` und verlangt eine erneute
 * Prüfung. Nur eine offene Frage; die gezeigte Fassung selbst ist `invalid_input`, eine Custom-Seite `unsupported`.
 */
export function restoreFromHistory(
  interaction: Interaction,
  stored: StoredVersion,
  expected: number,
  now: number
): Interaction | Refusal<'conflict' | 'closed' | 'expired' | 'invalid_input' | 'unsupported'> {
  if (expected !== interaction.version) return refuse('conflict', '/version')
  // Das Paket einer Custom-Seite gehört zu ihrer Fassung (Ticket 12) und bleibt nicht im Verlauf.
  if (interaction.content.type === 'custom') return refuse('unsupported', '/restore')
  if (stored.version === interaction.version) return refuse('invalid_input', '/restore')
  const revised = reviseInteraction(interaction, { baseVersion: expected, content: stored.content }, now)
  if ('reason' in revised) return revised
  if (!isOpen(interaction.state)) return refuse('closed')
  const { title: _title, mainAction: _mainAction, schema: _schema, ...rest } = revised
  return {
    ...rest,
    ...(stored.title !== undefined && { title: stored.title }),
    ...(stored.mainAction !== undefined && { mainAction: stored.mainAction }),
    ...(stored.schema && { schema: stored.schema }),
    restoredFrom: stored.version
  }
}
