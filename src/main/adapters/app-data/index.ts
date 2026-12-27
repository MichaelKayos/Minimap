/** Der Speicher der App-Daten über JSON-Dateien im Nutzerdatenordner. */
import { DatabaseSync } from 'node:sqlite'
import { dirname } from 'node:path'
import { mkdirSync, renameSync, rmSync } from 'node:fs'
import { asObject, isRecord } from '../../../shared/util/as-object'
import type { AppData, AppFile } from '../../ports/app-data'
import type { Logger } from '../../ports/logger'
import type { StoredRead, StoredWrite } from '../../ports/stored-content'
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
function withoutVersion(value: Record<string, unknown> | undefined): Record<string, unknown> | undefined {
  if (!value) return undefined
  const { version: _version, ...rest } = value
  return rest
}

const UNREADABLE = { ok: false, reason: 'io' } as const

/** Die Dateien, die App und Autopilot ohne Fenster zugleich ändern. */
const SHARED: ReadonlySet<AppFile> = new Set([
  'autopilot.json',
  'autopilot-runs.json',
  'autopilot-run-counts.json',
  'worktrees.json'
])

function openLock(path: string): DatabaseSync {
  mkdirSync(dirname(path), { recursive: true })
  const lock = new DatabaseSync(path + '.lock')
  try {
    lock.exec('PRAGMA busy_timeout=2500; BEGIN IMMEDIATE')
    return lock
  } catch (error) {
    lock.close()
    throw error
  }
}

export function createAppData(pathOf: (file: AppFile) => string, log?: Logger): AppData {
  const retry = { retryBusy: platform.id === 'win32' }

  /** Führt `work` aus; ein Fehler des Dateisystems wird zum Grund `io` und kommt ins Protokoll. */
  function attempt<T>(event: string, work: () => T): T | typeof UNREADABLE {
    try {
      return work()
    } catch (error) {
      log?.error(event, error)
      return UNREADABLE
    }
  }

  /** Mehrere Wächter teilen die Dateien. Die Sperre gilt vom Lesen bis zum atomaren Umbenennen. */
  function transaction(file: AppFile, path: string, write: () => StoredWrite): StoredWrite {
    if (!SHARED.has(file)) return write()
    const opened = attempt('app-data.lock', () => ({ lock: openLock(path) }))
    if (!('lock' in opened)) return opened
    try {
      return write()
    } finally {
      opened.lock.close()
    }
  }

  /** Der Inhalt zum Ändern; ein Grund, wenn nichts geschrieben werden darf. */
  function contentToChange(file: AppFile, path: string): StoredRead {
    const read = readJsonFileChecked(path)
    const value = normalised(file, read.value)
    if (isNewer(value)) {
      log?.info('app-data.newer-version', { file: path })
      return { ok: false, reason: 'unsupported-version' }
    }
    // Gültiges JSON in falscher Form (Liste, Zahl, `null`) gilt wie eine kaputte Datei.
    const wrongShape = !read.corrupt && value !== undefined && !isRecord(value)
    if (read.corrupt || (value !== undefined && !isRecord(value))) {
      // Die kaputte Datei bleibt als Sicherung, bevor etwas an ihre Stelle tritt.
      const backup = `${path}.corrupt-${new Date().toISOString().replace(/[:.]/g, '-')}`
      renameSync(path, backup)
      log?.info('app-data.corrupt', { file: path, backup, ...(wrongShape ? { reason: 'wrong-shape' } : {}) })
      return { ok: true, value: undefined }
    }
    return { ok: true, value: withoutVersion(value) }
  }

  function save(path: string, value: unknown): StoredWrite {
    if (!isRecord(value)) throw new TypeError(`app-data: ${path} must be a JSON object`)
    return attempt('app-data.write', () => {
      writeJsonFile(path, { version: VERSION, ...value }, retry)
      return { ok: true }
    })
  }

  const read: AppData['read'] = (file) =>
    attempt('app-data.read', () => {
      const stored = readJsonFileChecked(pathOf(file))
      const value = normalised(file, stored.value)
      if (isNewer(value)) return { ok: false, reason: 'unsupported-version' }
      if (stored.corrupt || (value !== undefined && !isRecord(value))) return { ok: false, reason: 'corrupt' }
      return { ok: true, value: withoutVersion(value) }
    })

  /** Lesen, `change` anwenden, schreiben. Was `change` wirft, ist ein Fehler im Code und bleibt einer. */
  const update: AppData['update'] = (file, change, options) => {
    const path = pathOf(file)
    return transaction(file, path, () => {
      const current =
        options?.onCorrupt === 'preserve' ? read(file) : attempt('app-data.read', () => contentToChange(file, path))
      if (!current.ok) return current
      const next = change(current.value)
      return next === undefined ? { ok: false, reason: 'unchanged' } : save(path, next)
    })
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
    read,
    setKey: (file, key, value) =>
      update(file, (current) => {
        const next = { ...asObject(current) }
        if (value === undefined) delete next[key]
        else next[key] = value
        return next
      }),
    update
  }
}
