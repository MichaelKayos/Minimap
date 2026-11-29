/** JSON-Dateien lesen und die eigenen der App schreiben. */
import { mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs'
import { dirname } from 'node:path'

/** Was kein Objekt ist, gilt als leeres. */
export const asObject = (value: unknown): Record<string, unknown> =>
  value && typeof value === 'object' && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : {}

/**
 * `undefined`, wenn es die Datei nicht gibt oder sie kein JSON enthält.
 * Nicht lesbar heißt nicht leer: Dann schlägt der Aufruf fehl, sonst würde der
 * Inhalt überschrieben.
 */
export function readJsonFile(file: string): unknown {
  let text: string
  try {
    text = readFileSync(file, 'utf8')
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'ENOENT') return undefined
    throw error
  }
  try {
    return JSON.parse(text)
  } catch {
    return undefined
  }
}

// Synchron, damit sich zwei Änderungen nicht überholen.
export function writeJsonFile(file: string, value: unknown): void {
  mkdirSync(dirname(file), { recursive: true })
  // Erst daneben schreiben: Ein Abbruch lässt die alte Datei heil.
  const draft = `${file}.tmp`
  writeFileSync(draft, JSON.stringify(value, null, 2))
  renameSync(draft, file)
}
