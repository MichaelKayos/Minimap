/** Der Speicher der App-Daten über JSON-Dateien im Nutzerdatenordner. */
import { asObject } from '../../../shared/as-object'
import type { AppData, AppFile } from '../../ports/app-data'
import { readJsonFile, writeJsonFile } from './json-file'

/**
 * `pathOf` nennt den Pfad einer Datei. Alle Zugriffe laufen synchron: Lesen, Ändern und
 * Schreiben von `setKey` kann kein anderer Aufruf unterbrechen, die Schreibzugriffe je
 * Datei stehen damit in einer Reihe. Ein zweiter Prozess schreibt nicht mit: `compose`
 * lässt nur eine Instanz je Profil zu.
 */
export function createAppData(pathOf: (file: AppFile) => string): AppData {
  return {
    read: (file) => readJsonFile(pathOf(file)),
    setKey(file, key, value) {
      const path = pathOf(file)
      const next = { ...asObject(readJsonFile(path)) }
      if (value === undefined) delete next[key]
      else next[key] = value
      writeJsonFile(path, next)
    },
    replace: (file, value) => writeJsonFile(pathOf(file), value)
  }
}
