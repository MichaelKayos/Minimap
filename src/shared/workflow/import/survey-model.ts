/**
 * Die Form der Übersicht eines Imports (Spec anforderungen-importieren,
 * Entscheidungen 3 und 4) und was die Oberfläche daraus rechnet: Status je
 * Zuordnung und die Vorbelegung. Ohne YAML: Gezählt wird in `survey.ts` im
 * Hauptprozess; dieses Modul lädt auch die Oberfläche.
 */
import { compareText } from '../../util/compare'
import type { TriageStatus } from '../model'
import {
  MAX_IMPORT_VALUE_LENGTH,
  MAX_IMPORT_VALUES,
  defaultImportStatus,
  defaultTypeTarget,
  typeTarget,
  type ImportFields,
  type ImportMapping,
  type ImportTypeTarget
} from './mapping'

/** Ein Wert mit seiner Anzahl; ein leerer Status ist `''`. */
export interface ImportCount {
  value: string
  count: number
}

interface ImportTypeCount extends ImportCount {
  /** Die Status der Dateien dieses Typs. */
  statuses: ImportCount[]
}

export interface ImportSurvey {
  /** Die Felder, nach denen gezählt wurde. */
  fields: ImportFields
  /** Alle Dateien. */
  files: number
  /** Dateien ohne Typ; Dateien mit ungültiger Frontmatter zählen weder hier noch unter `types`. */
  withoutType: number
  /** Je Typwert, häufigster zuerst. */
  types: ImportTypeCount[]
}

/** Häufigste zuerst, bei gleicher Zahl nach dem Wert. */
export const byCount = (a: ImportCount, b: ImportCount): number => b.count - a.count || compareText(a.value, b.value)

/**
 * Die Status der Dateien, deren Typ nach `mapping` auf Ticket oder Feature fällt,
 * mit Anzahl: Auch ein Feature nimmt seinen Status (`wontfix` wird `sunset`).
 */
export function mappedStatusCounts(survey: ImportSurvey, mapping: ImportMapping): ImportCount[] {
  const counts = new Map<string, number>()
  for (const type of survey.types) {
    const { level } = typeTarget(mapping, type.value)
    if (level !== 'ticket' && level !== 'feature') continue
    for (const { value, count } of type.statuses) counts.set(value, (counts.get(value) ?? 0) + count)
  }
  return [...counts].map(([value, count]) => ({ value, count })).sort(byCount)
}

/**
 * Passt die Übersicht in eine Zuordnung? Höchstens `MAX_IMPORT_VALUES` Typen und
 * ebenso viele Status, keiner länger als `MAX_IMPORT_VALUE_LENGTH`; sonst nimmt
 * weder der Vertrag noch die Einstellung die Zuordnung (`too-many-values`).
 */
export function surveyFits(survey: ImportSurvey): boolean {
  const statuses = new Set(survey.types.flatMap((type) => type.statuses.map(({ value }) => value)))
  const values = [...survey.types.map(({ value }) => value), ...statuses]
  return (
    survey.types.length <= MAX_IMPORT_VALUES &&
    statuses.size <= MAX_IMPORT_VALUES &&
    values.every((value) => value.length <= MAX_IMPORT_VALUE_LENGTH)
  )
}

/**
 * Die Vorbelegung (Entscheidungen 3 und 4) für alle gefundenen Typen und
 * Status, auch die der Features: Ein Feature, dessen Status auf `wontfix`
 * fällt, wird `sunset`.
 */
export function defaultImportMapping(survey: ImportSurvey): ImportMapping {
  const types = survey.types.map(({ value }): [string, ImportTypeTarget] => [value, defaultTypeTarget(value)])
  const statuses = new Set(survey.types.flatMap((type) => type.statuses.map(({ value }) => value)))
  return {
    fields: survey.fields,
    types: Object.fromEntries(types),
    statuses: Object.fromEntries(
      [...statuses].map((value): [string, TriageStatus] => [value, defaultImportStatus(value)])
    )
  }
}
