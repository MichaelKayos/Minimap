/** Der Speicher der App-Daten über JSON-Dateien im Nutzerdatenordner. */
import { renameSync } from 'node:fs'
import { asObject } from '../../../shared/util/as-object'
import type { AppData, AppFile } from '../../ports/app-data'
import type { Logger } from '../../ports/logger'
import { readJsonFileChecked, writeJsonFile } from './json-file'

/** Die Fassung der Dateien, die diese App schreibt. Eine Datei ohne `version` gilt als Fassung 1. */
const VERSION = 1

function isNewer(value: unknown): boolean {
  const version = asObject(value)['version']
  return typeof version === 'number' && version > VERSION
}

/**
 * `pathOf` nennt den Pfad einer Datei. Alle Zugriffe laufen synchron: Lesen, Ändern und
 * Schreiben von `setKey` und `update` kann kein anderer Aufruf unterbrechen, die Schreibzugriffe je
 * Datei stehen damit in einer Reihe. Ein zweiter Prozess schreibt nicht mit: `compose`
 * lässt nur eine Instanz je Profil zu.
 */
export function createAppData(pathOf: (file: AppFile) => string, log?: Logger): AppData {
  /** Der Inhalt zum Ändern; `undefined`, wenn nichts geschrieben werden darf (neuere Fassung). */
  function contentToChange(path: string): { value: unknown } | undefined {
    const { value, corrupt } = readJsonFileChecked(path)
    if (isNewer(value)) {
      log?.info('app-data.newer-version', { file: path })
      return undefined
    }
    if (corrupt) {
      // Die kaputte Datei bleibt als Sicherung, bevor etwas an ihre Stelle tritt.
      const backup = `${path}.corrupt-${new Date().toISOString().replace(/[:.]/g, '-')}`
      renameSync(path, backup)
      log?.info('app-data.corrupt', { file: path, backup })
    }
    return { value }
  }

  return {
    read: (file) => readJsonFileChecked(pathOf(file)).value,
    setKey(file, key, value) {
      const path = pathOf(file)
      const current = contentToChange(path)
      if (!current) return
      const next = { ...asObject(current.value) }
      if (value === undefined) delete next[key]
      else next[key] = value
      writeJsonFile(path, next)
    },
    update(file, change) {
      const path = pathOf(file)
      const current = contentToChange(path)
      if (current) writeJsonFile(path, change(current.value))
    }
  }
}
