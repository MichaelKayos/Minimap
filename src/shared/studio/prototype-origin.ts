/**
 * Die Herkunft eines Prototyps aus einer Interaktion (agent-driven-interactions/20, Q46): welche Frage, welche
 * Fassung und wann kopiert; mit dem Titel der Frage zur Zeit der Kopie (Review B18). Nur Anzeige: Die Datei liegt im Projekt und jeder kann sie ändern, darum leitet nichts
 * aus ihr einen Besitzer, eine Freigabe oder eine Prüfung ab. In der Datei Snake-Case (`interaction_id`,
 * `title`, `version`, `copied_at`); eine unpassende Herkunft fällt beim Lesen weg, die Datei bleibt gültig.
 */
import * as v from 'valibot'
import { counterSchema, ID_PATTERN } from '../interactions/ids'

/** Höchstens so lang ist der Titel der Ausgangsfrage in der Herkunft. */
const ORIGIN_TITLE_MAX = 200

/** Woher ein Prototyp kommt, wie die App ihn zeigt. */
export interface PrototypeOrigin {
  interactionId: string
  /** Der Titel der Ausgangsfrage, wenn sie einen hatte. */
  title?: string | undefined
  version: number
  /** ISO-Zeitpunkt der Kopie. */
  copiedAt: string
}

/** Die Herkunft, wie sie in der Datei und im Vertrag steht. */
const originFileSchema = v.object({
  interaction_id: v.pipe(v.string(), v.regex(ID_PATTERN)),
  title: v.optional(v.pipe(v.string(), v.nonEmpty(), v.maxLength(ORIGIN_TITLE_MAX))),
  version: counterSchema,
  copied_at: v.pipe(v.string(), v.isoTimestamp())
})

/** Die Herkunft der Datei; fehlt sie oder passt sie nicht, `undefined`. */
export function readOrigin(raw: unknown): PrototypeOrigin | undefined {
  const read = v.safeParse(originFileSchema, raw)
  if (!read.success) return undefined
  const { interaction_id: interactionId, title, version, copied_at: copiedAt } = read.output
  return { interactionId, ...(title !== undefined && { title }), version, copiedAt }
}

/** Die Herkunft als Feld der Datei. */
export const originFields = ({ interactionId, title, version, copiedAt }: PrototypeOrigin) => ({
  interaction_id: interactionId,
  ...(title !== undefined && { title: title.slice(0, ORIGIN_TITLE_MAX) }),
  version,
  copied_at: copiedAt
})
