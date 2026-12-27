/**
 * Was die Quelle eines Imports enthält, bevor der Nutzer zuordnet
 * (Spec anforderungen-importieren, Entscheidungen 3 und 4): je Typwert die
 * Anzahl und je Typ die Status mit Anzahl. Die Status hängen am Typ, damit der
 * Dialog nach jeder Änderung der Typ-Zuordnung die Status neu zählen kann
 * (`mappedStatusCounts` in `survey-model.ts`), ohne die Quelle erneut zu lesen.
 * Liest YAML (`source.ts`); die Oberfläche nimmt nur `survey-model.ts`.
 */
import * as v from 'valibot'
import { defaultImportFields, importFieldsSchema, type ImportFields } from './mapping'
import { fieldValue, readImportEntries, type ImportEntry, type ImportSourceFile } from './source'
import { byCount, type ImportCount, type ImportSurvey } from './survey-model'

function counted(values: Iterable<string>): ImportCount[] {
  const counts = new Map<string, number>()
  for (const value of values) counts.set(value, (counts.get(value) ?? 0) + 1)
  return [...counts].map(([value, count]) => ({ value, count })).sort(byCount)
}

/** Zählt Typen und Status in schon gelesenen Dateien (`importSession`). Ungültige Feldnamen fallen auf die Vorgabe zurück, gültige ohne Leerraum außen. */
export function surveyEntries(
  entries: readonly ImportEntry[],
  wanted: ImportFields = defaultImportFields
): ImportSurvey {
  const checked = v.safeParse(importFieldsSchema, wanted)
  const fields = checked.success ? checked.output : defaultImportFields
  const byType = new Map<string, string[]>()
  let withoutType = 0
  for (const entry of entries) {
    // Ungültige Frontmatter: weder ein Typ noch „ohne Typ“; die Vorschau nennt sie eigens (`invalid-frontmatter`).
    if (entry.invalid) continue
    const type = fieldValue(entry, fields.type)
    if (!type) {
      withoutType++
      continue
    }
    const statuses = byType.get(type) ?? []
    statuses.push(fieldValue(entry, fields.status))
    byType.set(type, statuses)
  }
  const types = [...byType]
    .map(([value, statuses]) => ({ value, count: statuses.length, statuses: counted(statuses) }))
    .sort(byCount)
  return { fields, files: entries.length, withoutType, types }
}

/** Je gefundenem Typ und Status die Anzahl. `fields` bestimmt Typ- und Statusfeld. */
export function surveyImport(
  files: readonly ImportSourceFile[],
  fields: ImportFields = defaultImportFields
): ImportSurvey {
  return surveyEntries(readImportEntries(files), fields)
}
