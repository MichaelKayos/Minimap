/** Der Speicher der App-Daten über JSON-Dateien im Nutzerdatenordner. */
import { renameSync } from 'node:fs'
import { asObject, isRecord } from '../../../shared/util/as-object'
import type { AppData, AppFile } from '../../ports/app-data'
import type { Logger } from '../../ports/logger'
import { platform } from '../platform'
import { readJsonFileChecked, writeJsonFile } from './json-file'

/** Die Fassung der Dateien, die diese App schreibt. Eine Datei ohne `version` gilt als Fassung 1. */
const VERSION = 1

function isNewer(value: unknown): boolean {
  const version = asObject(value)['version']
  return typeof version === 'number' && version > VERSION
}

/**
 * Jede Datei ist ein Objekt und trägt `version`. Fassung 1 ohne `version` kannte
 * `environments.json` als Liste; sie wird beim Lesen zu `{ entries }`.
 */
function normalised(file: AppFile, value: unknown): unknown {
  return file === 'environments.json' && Array.isArray(value) ? { entries: value } : value
}

/** Der Inhalt ohne `version`: Die Aufrufer sehen nur ihre Schlüssel. */
function withoutVersion(value: unknown): unknown {
  if (!isRecord(value)) return value
  const { version: _version, ...rest } = value
  return rest
}

export function createAppData(pathOf: (file: AppFile) => string, log?: Logger): AppData {
  const retry = { retryBusy: platform.id === 'win32' }

  /** Der Inhalt zum Ändern; `undefined`, wenn nichts geschrieben werden darf (neuere Fassung). */
  function contentToChange(file: AppFile, path: string): { value: unknown } | undefined {
    const read = readJsonFileChecked(path)
    const value = normalised(file, read.value)
    if (isNewer(value)) {
      log?.info('app-data.newer-version', { file: path })
      return undefined
    }
    // Gültiges JSON in falscher Form (Liste, Zahl, `null`) gilt wie eine kaputte Datei.
    const wrongShape = !read.corrupt && value !== undefined && !isRecord(value)
    if (read.corrupt || wrongShape) {
      // Die kaputte Datei bleibt als Sicherung, bevor etwas an ihre Stelle tritt.
      const backup = `${path}.corrupt-${new Date().toISOString().replace(/[:.]/g, '-')}`
      renameSync(path, backup)
      log?.info('app-data.corrupt', { file: path, backup, ...(wrongShape ? { reason: 'wrong-shape' } : {}) })
      return { value: undefined }
    }
    return { value: withoutVersion(value) }
  }

  function save(path: string, value: unknown): void {
    if (!isRecord(value)) throw new TypeError(`app-data: ${path} must be a JSON object`)
    writeJsonFile(path, { version: VERSION, ...value }, retry)
  }

  return {
    read: (file) => withoutVersion(normalised(file, readJsonFileChecked(pathOf(file)).value)),
    inspect(file) {
      try {
        const read = readJsonFileChecked(pathOf(file))
        if (read.corrupt || isNewer(read.value)) return { kind: 'unavailable' }
        const value = normalised(file, read.value)
        if (value === undefined) return { kind: 'missing' }
        if (!isRecord(value)) return { kind: 'unavailable' }
        const { version: _version, ...contents } = value
        return { kind: 'read', value: contents }
      } catch (error) {
        log?.error('app-data.read', error)
        return { kind: 'unavailable' }
      }
    },
    readChecked(file) {
      const read = readJsonFileChecked(pathOf(file))
      const value = normalised(file, read.value)
      if (isNewer(value)) return { ok: false, reason: 'unsupported-version' }
      if (read.corrupt || (value !== undefined && !isRecord(value))) return { ok: false, reason: 'corrupt' }
      return { ok: true, value: withoutVersion(value) }
    },
    setKey(file, key, value) {
      const path = pathOf(file)
      const current = contentToChange(file, path)
      if (!current) return
      const next = { ...asObject(current.value) }
      if (value === undefined) delete next[key]
      else next[key] = value
      save(path, next)
    },
    update(file, change) {
      const path = pathOf(file)
      const current = contentToChange(file, path)
      if (!current) return
      const next = change(current.value)
      if (next !== undefined) save(path, next)
    }
  }
}
