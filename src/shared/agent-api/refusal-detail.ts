/**
 * Die Einzelheit einer Ablehnung (agenten-zugriff/30, ADR 0047): was neben dem Grund zu korrigieren ist, in
 * geschlossener Form. Rein: kein Node, kein Electron.
 *
 * In der App gilt die Form streng (`RefusalDetail`). Von der Tür gelesen (`readRefusalDetail`) fällt jedes Feld weg,
 * das diese Fassung nicht lesen kann: Eine neuere App darf eine neue Regel nennen, ohne dass der Grund verloren geht.
 */
import * as v from 'valibot'
import { publicationReportSchema, type PublicationReport } from '../interactions/publication-report'
import { INPUT_RULES, type InputRule } from '../interactions/reasons'
import { isRecord } from '../util/as-object'

/** Was an einem abgelehnten Aufruf zu korrigieren ist; nie der gesendete Wert. */
export interface RefusalDetail {
  /** JSON-Pointer auf das Feld der Eingabe. */
  path?: string
  /** Die verletzte Regel. */
  rule?: InputRule
  /** Der Abschnitt der Dokumentation, der die Eingabe beschreibt. */
  docs?: string
  /** Der Bericht der Veröffentlichungsprüfung. */
  check?: PublicationReport
}

const text = v.pipe(v.string(), v.maxLength(1_024))
const fields = {
  path: text,
  rule: v.picklist(INPUT_RULES),
  docs: text,
  check: publicationReportSchema
}

/**
 * Die Form für `outputSchema`: Regel und Bericht nur grob, damit `tools/list` nicht je Werkzeug das ganze Schema des
 * Berichts trägt.
 */
export const publishedDetailSchema = v.object({
  path: v.optional(v.string()),
  rule: v.optional(v.string()),
  docs: v.optional(v.string()),
  check: v.optional(v.record(v.string(), v.unknown()))
})

/** Die lesbaren Felder einer fremden Einzelheit, oder `undefined`, wenn keines bleibt. */
export function readRefusalDetail(value: unknown): RefusalDetail | undefined {
  if (!isRecord(value)) return undefined
  const read = Object.entries(fields).flatMap(([name, schema]) => {
    const field = v.safeParse(schema, value[name])
    return field.success ? [[name, field.output] as const] : []
  })
  return read.length > 0 ? (Object.fromEntries(read) as RefusalDetail) : undefined
}

/** Grund und, wenn es eine gibt, Einzelheit: die Felder, die jede Form der Antwort gemeinsam trägt. */
export function refusalFields<R extends string>({
  reason,
  detail
}: {
  reason: R
  detail?: RefusalDetail | undefined
}): {
  reason: R
  detail?: RefusalDetail
} {
  return detail === undefined ? { reason } : { reason, detail }
}
