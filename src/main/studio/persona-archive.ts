import * as v from 'valibot'
import type { AppData, AppFile } from '../ports/app-data'

// Nur eine fehlende Datei ist ein leeres Archiv. Den Lesestand für die Schreibprüfung behalten.
export function readArchive<T extends v.GenericSchema>(data: AppData, file: AppFile, schema: T) {
  const read = data.readChecked(file)
  if (!read.ok) return undefined
  const parsed = v.safeParse(schema, read.value ?? { entries: [] })
  if (!parsed.success) return undefined
  return { before: read.value, archive: parsed.output }
}
