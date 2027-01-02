/** Der Speicher der App-Daten über JSON-Dateien im Nutzerdatenordner. */
import { DatabaseSync } from 'node:sqlite'
import { dirname } from 'node:path'
import { copyFileSync, mkdirSync, renameSync, rmSync, statSync } from 'node:fs'
import * as v from 'valibot'
import { asObject, isRecord } from '../../../shared/util/as-object'
import { APP_FILES, type AppData, type AppFile } from '../../ports/app-data'
import { storeOf } from '../../ports/app-data-stores'
import type { WatchedLogger } from '../../ports/logger'
import type { StoredRead, StoredWrite } from '../../ports/stored-content'
import { platform } from '../platform'
import { readFeedbackFile } from './feedback-file'
import { prepareFeedbackRestart } from './feedback-recovery'
import { parseJsonContent, readJsonFileChecked, removeLeftDrafts, writeJsonFile } from './json-file'
import { watchStores } from './store-watch'

/** Die Fassung der Dateien, die diese App schreibt. Eine Datei ohne `version` gilt als Fassung 1. */
const VERSION = 1
const feedbackVersion = v.optional(v.pipe(v.number(), v.integer(), v.minValue(1)))

function isNewer(value: unknown): boolean {
  const version = asObject(value)['version']
  return typeof version === 'number' && version > VERSION
}

/** Jede Datei ist ein Objekt und trägt `version`. Fassung 1 ohne `version` kannte Listen; sie bekommen ihren Schlüssel. */
function normalised(file: AppFile, value: unknown): unknown {
  const { listAs } = storeOf(file)
  return listAs && Array.isArray(value) ? { [listAs]: value } : value
}

/** Der Inhalt ohne `version`: Die Aufrufer sehen nur ihre Schlüssel. */
function withoutVersion(value: Record<string, unknown> | undefined): Record<string, unknown> | undefined {
  if (!value) return undefined
  const { version: _version, ...rest } = value
  return rest
}

// Für das Lesen und die Rückfrage zum Beiseitelegen gelten dieselben Versionsregeln.
function checkedContent(file: AppFile, stored: ReturnType<typeof parseJsonContent>): StoredRead {
  const value = normalised(file, stored.value)
  if (file === APP_FILES.feedbackDrafts && !v.is(feedbackVersion, asObject(value)['version'])) {
    return { ok: false, reason: 'corrupt' }
  }
  if (isNewer(value)) return { ok: false, reason: 'unsupported-version' }
  if (stored.corrupt || (value !== undefined && !isRecord(value))) return { ok: false, reason: 'corrupt' }
  return { ok: true, value: withoutVersion(value) }
}

/** So lange nach einer Änderung trägt der Stempel nicht: Die Uhren der Dateisysteme sind grob. */
const STAMP_SETTLE_MS = 3_000

function stampAt(path: string): string | undefined {
  try {
    const { dev, ino, size, mtimeNs, ctimeNs } = statSync(path, { bigint: true })
    const changedMs = Number((mtimeNs > ctimeNs ? mtimeNs : ctimeNs) / 1_000_000n)
    if (Date.now() - changedMs < STAMP_SETTLE_MS) return undefined
    return [dev, ino, size, mtimeNs, ctimeNs].join(':')
  } catch {
    return undefined
  }
}

const UNREADABLE = { ok: false, reason: 'io' } as const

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

export function createAppData(pathOf: (file: AppFile) => string, log?: WatchedLogger): AppData {
  const watch = watchStores(log)
  const retry = { retryBusy: platform.id === 'win32' }

  /** Ordner, in denen seit dem Start schon aufgeräumt ist. */
  const tidied = new Set<string>()
  /** Vor dem ersten Schreiben: was ein Absturz liegen ließ, auch von Dateien, die heute niemand ändert. */
  function tidy(folder: string): void {
    if (tidied.has(folder)) return
    tidied.add(folder)
    removeLeftDrafts(folder)
  }

  /** Ein Dateisystemfehler wird zu `io`. Bei privaten Rückmeldungen steht nur der Grund im Protokoll. */
  function attempt<T>(file: AppFile, event: string, work: () => T): T | typeof UNREADABLE {
    try {
      return work()
    } catch (error) {
      log?.error(event, file === APP_FILES.feedbackDrafts ? 'io' : error)
      return UNREADABLE
    }
  }

  /** Mehrere Wächter teilen die Dateien. Die Sperre gilt vom Lesen bis zum atomaren Umbenennen. */
  function transaction(file: AppFile, path: string, write: () => StoredWrite): StoredWrite {
    if (!storeOf(file).shared) return write()
    const opened = attempt(file, 'app-data.lock', () => ({ lock: openLock(path) }))
    if (!('lock' in opened)) return opened
    try {
      return write()
    } finally {
      opened.lock.close()
    }
  }

  function readContent(file: AppFile, path: string): StoredRead {
    if (file !== APP_FILES.feedbackDrafts) {
      const stored = readJsonFileChecked(path)
      watch.size(file, 'read', stored.bytes)
      return checkedContent(file, stored)
    }
    const bytes = readFeedbackFile(path)
    if (bytes === 'missing') return { ok: true, value: undefined }
    if (bytes === 'unavailable') return UNREADABLE
    if (bytes === 'move') return { ok: false, reason: 'corrupt' }
    watch.size(file, 'read', bytes.length)
    return checkedContent(file, parseJsonContent(bytes))
  }

  /** Der Inhalt zum Ändern; ein Grund, wenn nichts geschrieben werden darf. */
  function contentToChange(file: AppFile, path: string, isCopied = false): StoredRead {
    const read = readJsonFileChecked(path)
    watch.size(file, 'read', read.bytes)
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
      if (isCopied) copyFileSync(path, backup)
      else renameSync(path, backup)
      log?.info('app-data.corrupt', { file: path, backup, ...(wrongShape ? { reason: 'wrong-shape' } : {}) })
      return { ok: true, value: undefined }
    }
    return { ok: true, value: withoutVersion(value) }
  }

  function save(file: AppFile, path: string, value: unknown): StoredWrite {
    if (!isRecord(value))
      throw new TypeError(`app-data: ${file === APP_FILES.feedbackDrafts ? file : path} must be a JSON object`)
    return attempt(file, 'app-data.write', () => {
      tidy(dirname(path))
      const bytes = writeJsonFile(
        path,
        { version: VERSION, ...value },
        { ...retry, compact: storeOf(file).compact === true, privateFile: file === APP_FILES.nativeDrafts }
      )
      watch.size(file, 'write', bytes)
      return { ok: true }
    })
  }

  const readNow: AppData['read'] = (file) => attempt(file, 'app-data.read', () => readContent(file, pathOf(file)))

  /** Lesen, `change` anwenden, schreiben. Was `change` wirft, ist ein Fehler im Code und bleibt einer. */
  const updateNow: AppData['update'] = (file, change, options) => {
    const feedback = file === APP_FILES.feedbackDrafts
    const path = feedback ? attempt(file, 'app-data.read', () => pathOf(file)) : pathOf(file)
    if (typeof path !== 'string') return path
    return transaction(file, path, () => {
      const current = attempt(file, 'app-data.read', () =>
        feedback || options?.onCorrupt === 'preserve'
          ? readContent(file, path)
          : contentToChange(file, path, options?.onCorrupt === 'copy')
      )
      if (!current.ok) return current
      const next = change(current.value)
      return next === undefined ? { ok: false, reason: 'unchanged' } : save(file, path, next)
    })
  }

  // Hier läuft jeder Zugriff durch: einmal benannt, nie ein Lesen im Schreiben extra.
  const read: AppData['read'] = (file) => watch.during(file, 'read', () => readNow(file))
  const update: AppData['update'] = (file, change, options) =>
    watch.during(file, 'write', () => updateNow(file, change, options))

  return {
    prepareFeedbackRestart: () =>
      prepareFeedbackRestart(
        () => pathOf(APP_FILES.feedbackDrafts),
        (bytes) => checkedContent(APP_FILES.feedbackDrafts, parseJsonContent(bytes)),
        VERSION
      ),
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
    stampOf: (file) => stampAt(pathOf(file)),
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
