/** Der Speicher der App-Daten über JSON-Dateien im Nutzerdatenordner. */
import { DatabaseSync } from 'node:sqlite'
import { dirname } from 'node:path'
import { mkdirSync, renameSync, rmSync } from 'node:fs'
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
function withoutVersion(value: Record<string, unknown> | undefined): Record<string, unknown> | undefined
function withoutVersion(value: unknown): unknown
function withoutVersion(value: unknown): unknown {
  if (!isRecord(value)) return value
  const { version: _version, ...rest } = value
  return rest
}

/** Mehrere Wächter teilen die Dateien. Die Sperre gilt vom Lesen bis zum atomaren Umbenennen. */
function transaction<T>(file: AppFile, path: string, write: () => T): T {
  if (file !== 'autopilot.json' && file !== 'autopilot-runs.json' && file !== 'worktrees.json') return write()
  mkdirSync(dirname(path), { recursive: true })
  const lock = new DatabaseSync(path + '.lock')
  try {
    lock.exec('PRAGMA busy_timeout=2500; BEGIN IMMEDIATE')
    return write()
  } finally {
    lock.close()
  }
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

  const readChecked: AppData['readChecked'] = (file) => {
    try {
      const read = readJsonFileChecked(pathOf(file))
      const value = normalised(file, read.value)
      if (isNewer(value)) return { ok: false, reason: 'unsupported-version' }
      if (read.corrupt || (value !== undefined && !isRecord(value))) return { ok: false, reason: 'corrupt' }
      return { ok: true, value: withoutVersion(value) }
    } catch (error) {
      log?.error('app-data.read', error)
      return { ok: false, reason: 'io' }
    }
  }

  return {
    removeHistoryVersion(file) {
      if (!/^markdown-history\/[a-f0-9]{64}\/v-[a-f0-9-]{36}\.json$/.test(file)) return { reason: 'unavailable' }
      try {
        rmSync(pathOf(file), { force: true })
        return undefined
      } catch {
        return { reason: 'unavailable' }
      }
    },
    read: (file) => withoutVersion(normalised(file, readJsonFileChecked(pathOf(file)).value)),
    readChecked,
    inspect(file) {
      const result = readChecked(file)
      if (!result.ok) return { kind: 'unavailable' }
      return result.value === undefined ? { kind: 'missing' } : { kind: 'read', value: result.value }
    },
    setKey(file, key, value) {
      const path = pathOf(file)
      return transaction(file, path, () => {
        const current = contentToChange(file, path)
        if (!current) return false
        const next = { ...asObject(current.value) }
        if (value === undefined) delete next[key]
        else next[key] = value
        save(path, next)
      })
    },
    update(file, change, options) {
      const path = pathOf(file)
      transaction(file, path, () => {
        const current = options?.onCorrupt === 'preserve' ? readChecked(file) : contentToChange(file, path)
        if (!current || !('value' in current)) return
        const next = change(current.value)
        if (next !== undefined) save(path, next)
      })
    }
  }
}
