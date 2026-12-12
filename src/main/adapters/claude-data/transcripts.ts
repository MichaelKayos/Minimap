/**
 * Beobachtet die Transkripte und die Dateien der Subagents unter
 * `~/.claude/projects/` und hält je Datei fest, was der JSONL-Leser darin
 * gefunden hat. Bei der Archiv-Marke meldet es nur die Änderung; auswerten tut
 * sie das Agent SDK.
 */
import { stat } from 'node:fs/promises'
import { basename, dirname, join } from 'node:path'
import type { HistoryEntry } from '../../../shared/session'
import { transcriptPaths } from './transcript-paths'
import { readHistoryFile } from './history'
import type { FileWatcher, WatchRule } from '../../ports/file-watcher'
import type { Logger } from '../../ports/logger'
import type { TranscriptChange, TranscriptIndex, TranscriptSummary } from '../../ports/claude-data'
import { readTranscriptJob, readTranscriptSummary, type TranscriptJob } from './jsonl-reader'
import {
  addEnding,
  followEndings,
  isSubagentMetaName,
  readSubagentMetaFile,
  subagentIdOf,
  subagentStart,
  UNREAD_META,
  type Endings,
  type SubagentMeta
} from './subagents'
import { followStarts, readDerivedFrom, type DerivedFrom } from './started-sessions'
import type { StartedSession } from '../../ports/claude-data'
import { RecentCache } from '../../../shared/environment/recent-cache'
import { watchFolder, type WatchedStats } from './watch-folder'
import { sessionIdFrom, type SessionId } from '../../../shared/brands'

interface SubagentFile {
  /** Der jüngste Stand, der sich lesen ließ, und welcher Lesevorgang ihn brachte. */
  last?: { meta: SubagentMeta; readNo: number }
  /** So viele Lesevorgänge haben begonnen. */
  reads?: number
  /** Fehlt nach jeder Änderung. */
  read?: Promise<StartedSubagent> | undefined
}

interface StartedSubagent {
  id: string
  meta: SubagentMeta
  startedAt: number
}

interface SessionFile {
  kind: 'transcript' | 'subagent' | 'archive-mark'
  sessionId: SessionId
}

/** `parts` ist der Pfad ab `projects/`, in Teile zerlegt. */
function sessionFileOf(parts: string[]): SessionFile | undefined {
  const [, second = '', third, name = ''] = parts
  // <Projekt>/<Session>.jsonl
  if (parts.length === 2 && second.endsWith('.jsonl')) return fileOf('transcript', basename(second, '.jsonl'))
  // <Projekt>/<Session>/archived.json
  if (parts.length === 3 && third === 'archived.json') return fileOf('archive-mark', second)
  // <Projekt>/<Session>/subagents/agent-<ID>.meta.json
  if (parts.length === 4 && third === 'subagents' && isSubagentMetaName(name)) return fileOf('subagent', second)
  return undefined
}

/** Der Name aus dem Pfad wird zur ID, wenn er eine ist. */
function fileOf(kind: SessionFile['kind'], name: string): SessionFile | undefined {
  const sessionId = sessionIdFrom(name)
  return sessionId === undefined ? undefined : { kind, sessionId }
}

/** Dieselbe Datei, nur länger: Es wurde angehängt. */
function grew(previous: WatchedStats, stats: WatchedStats): boolean {
  return previous.dev === stats.dev && previous.ino === stats.ino && previous.size < stats.size
}

/** Ersetzt oder gekürzt statt nur ergänzt: Was aus dem alten Inhalt gelesen wurde, gilt nicht mehr. */
function rewritten(previous: WatchedStats, stats: WatchedStats): boolean {
  return previous.dev !== stats.dev || previous.ino !== stats.ino || stats.size < previous.size
}

/**
 * Wo solche Dateien liegen können: Tiefe 0 die Projekte, 1 die Transkripte und
 * die Ordner der Sessions, 2 darin, 3 in `subagents/`.
 */
const watchedFiles: WatchRule = {
  depth: 3,
  keep: [
    { depth: 2, name: 'archived.json' },
    { depth: 2, name: 'subagents' },
    { depth: 3, suffix: '.meta.json' }
  ]
}

/**
 * Beginnt zu beobachten. Das Promise ist erfüllt, sobald die vorhandenen
 * Dateien erfasst sind. Danach meldet `changed` jede Änderung.
 */
/** So viele Verläufe hält der Speicher, etwa die Leseansichten offener Fenster. */
const HISTORIES_KEPT = 4

export async function watchTranscripts(
  claudeDir: string,
  changed: (change?: TranscriptChange) => void,
  logger: Logger,
  watcher: FileWatcher
): Promise<TranscriptIndex> {
  /** Pfad des Transkripts, nach der ID der Session. */
  const paths = transcriptPaths(join(claudeDir, 'projects'))
  const files = paths.current
  const fileStats = new Map<string, WatchedStats>()
  const summaries = new Map<string, Promise<TranscriptSummary>>()
  /**
   * Der Job, nach Pfad des Transkripts. Sein Anfang ändert sich nicht mehr,
   * sobald er feststeht: Dann bleibt der Eintrag bis zum Ersetzen der Datei.
   */
  const jobs = new Map<string, Promise<TranscriptJob>>()
  /**
   * Der Verlauf, nach Pfad des Transkripts, mit dem Stand der Datei beim Lesen.
   * Eine Änderung der Datei verwirft ihn, auch bevor der Wächter sie meldet: Die
   * Liste der Sessions sieht die neue Änderungszeit schon über das SDK, und kommt
   * die Meldung danach, fragt das Fenster nicht noch einmal (technik/159).
   * Nur die zuletzt gelesenen bleiben (A10): Ein Verlauf kann viele MB groß sein.
   */
  const histories = new RecentCache<string, { mark: string | undefined; history: Promise<HistoryEntry[]> }>(
    HISTORIES_KEPT
  )
  /** Die Dateien der Subagents mit dem, was zuletzt zu lesen war, nach der ID der Session. */
  const subagents = new Map<string, Map<string, SubagentFile>>()
  /** Liest die Gegenprobe aus einem Transkript nach, nach dessen Pfad. */
  const endingReaders = new Map<string, () => Promise<Endings>>()
  /** Liest die Starts mit `claude --bg` aus einem Transkript, nach dessen Pfad. */
  const startReaders = new Map<string, () => Promise<StartedSession[]>>()
  /** Woher ein Transkript kommt, nach dessen Pfad. Die erste Zeile ändert sich nicht. */
  const origins = new Map<string, DerivedFrom>()

  /** `undefined`, solange die erste Zeile nicht ganz geschrieben ist. */
  async function derivedFrom(file: string): Promise<DerivedFrom | undefined> {
    const known = origins.get(file)
    if (known) return known
    const { complete, ...found } = await readDerivedFrom(file).catch(() => ({ complete: false }))
    if (!complete) return undefined
    origins.set(file, found)
    return found
  }

  function update(parts: string[], file: string, removed: boolean, stats?: WatchedStats): TranscriptChange | false {
    const found = sessionFileOf(parts)
    if (!found) return false
    const { kind, sessionId } = found
    if (kind === 'transcript') {
      return removed ? removeTranscript(sessionId, file) : updateTranscript(sessionId, file, stats)
    } else if (kind === 'subagent') {
      return updateSubagent(sessionId, file, removed)
    }
    return { kind: paths.ambiguous(sessionId) ? 'ambiguous' : 'archive', sessionId }
  }

  /** Was aus der Datei gelesen war, gilt nach einer Änderung nicht mehr. */
  function forgetRead(file: string): void {
    summaries.delete(file)
    histories.delete(file)
  }

  /** Starts, Herkunft und Job neu lesen, wenn die Datei ersetzt, gekürzt oder entfernt wurde. */
  function forgetStarts(file: string): void {
    startReaders.delete(file)
    origins.delete(file)
    jobs.delete(file)
  }

  function updateTranscript(sessionId: SessionId, file: string, stats: WatchedStats | undefined): TranscriptChange {
    const previous = fileStats.get(file)
    const appended = !!previous && !!stats && files.get(sessionId) === file && grew(previous, stats)
    forgetRead(file)
    if (previous && stats && rewritten(previous, stats)) forgetStarts(file)
    paths.record(sessionId, file, Number(stats?.mtimeMs ?? 0))
    if (stats) fileStats.set(file, stats)
    else fileStats.delete(file)
    if (paths.ambiguous(sessionId)) return { kind: 'ambiguous', sessionId }
    return { kind: appended ? 'append' : 'metadata', sessionId }
  }

  function removeTranscript(sessionId: SessionId, file: string): TranscriptChange {
    forgetRead(file)
    forgetStarts(file)
    endingReaders.delete(file)
    paths.remove(sessionId, file)
    fileStats.delete(file)
    return { kind: files.has(sessionId) ? 'ambiguous' : 'removed', sessionId }
  }

  function updateSubagent(sessionId: SessionId, file: string, removed: boolean): TranscriptChange | false {
    const known = subagents.get(sessionId) ?? new Map<string, SubagentFile>()
    if (removed) return known.delete(file) ? { kind: 'subagents', sessionId } : false
    const entry = known.get(file) ?? {}
    entry.read = undefined
    subagents.set(sessionId, known.set(file, entry))
    return { kind: 'subagents', sessionId }
  }

  function readSubagent(file: string, entry: SubagentFile): Promise<StartedSubagent> {
    if (entry.read) return entry.read
    const readNo = (entry.reads = (entry.reads ?? 0) + 1)
    const read: Promise<StartedSubagent> = Promise.all([readSubagentMetaFile(file), subagentStart(file)]).then(
      ([meta, startedAt]) => {
        // Halb geschrieben: Dann gilt weiter, was davor dastand.
        // Ein früher begonnener Lesevorgang kann zuletzt fertig werden.
        if (meta && readNo > (entry.last?.readNo ?? 0)) entry.last = { meta, readNo }
        else if (!meta && entry.read === read) entry.read = undefined
        return { id: subagentIdOf(file), meta: entry.last?.meta ?? UNREAD_META, startedAt }
      }
    )
    entry.read = read
    return read
  }

  async function endingsIn(transcriptFiles: string[]): Promise<Endings> {
    const merged: Endings = new Map()
    const read = transcriptFiles.map((file) => {
      const readEndings = endingReaders.get(file) ?? followEndings(file)
      endingReaders.set(file, readEndings)
      return readEndings()
    })
    for (const endings of await Promise.all(read)) {
      for (const [id, ending] of endings) addEnding(merged, id, ending)
    }
    return merged
  }

  const watching = await watchFolder(
    join(claudeDir, 'projects'),
    { rule: watchedFiles, update },
    changed,
    logger,
    watcher
  )

  return {
    close: () => watching.close(),
    canReadSingle: paths.canReadSingle,
    modifiedAt(sessionId) {
      const file = files.get(sessionId)
      const stats = file ? fileStats.get(file) : undefined
      if (!stats || !('mtimeNs' in stats)) return stats?.mtimeMs
      // Dieselbe Umrechnung wie bei der Zahl aus fs.stat, samt Bruchteilen.
      const ns = stats.mtimeNs
      return Number(ns / 1_000_000_000n) * 1_000 + Number(ns % 1_000_000_000n) / 1_000_000
    },
    neighboursOf(sessionIds) {
      const folders = new Set<string>()
      for (const id of sessionIds) {
        const file = files.get(id)
        if (file) folders.add(dirname(file))
      }
      return [...files].filter(([, file]) => folders.has(dirname(file))).map(([id]) => id)
    },
    async historyOf(sessionId) {
      const file = files.get(sessionId)
      if (!file) return []
      const stats = await stat(file).catch(() => undefined)
      const mark = stats && `${stats.dev}:${stats.ino}:${stats.size}:${stats.mtimeMs}`
      const cached = histories.get(file)
      if (cached && cached.mark === mark) return cached.history
      const history = readHistoryFile(file)
      histories.set(file, { mark, history })
      return history
    },
    async summaryOf(sessionId) {
      const file = files.get(sessionId)
      if (!file) return {}
      let summary = summaries.get(file)
      if (!summary) {
        summary = readTranscriptSummary(file)
        summaries.set(file, summary)
      }
      return summary
    },
    async startedSessionsOf(ids) {
      const read = ids
        .flatMap((id) => files.get(id) ?? [])
        .map((file) => {
          const readStarts = startReaders.get(file) ?? followStarts(file)
          startReaders.set(file, readStarts)
          return readStarts()
        })
      return (await Promise.all(read)).flat()
    },
    async launchedFrom(ids) {
      for (const file of ids.flatMap((id) => files.get(id) ?? [])) {
        const from = (await derivedFrom(file))?.launchedFrom
        if (from) return from
      }
      return undefined
    },
    async clearedFrom(sessionId) {
      const file = files.get(sessionId)
      return file ? (await derivedFrom(file))?.clearedFrom : undefined
    },
    async jobOf(sessionId) {
      const file = files.get(sessionId)
      if (!file) return undefined
      let read = jobs.get(file)
      if (!read) {
        read = readTranscriptJob(file)
        jobs.set(file, read)
      }
      const found = await read
      // Noch nicht geschrieben: Beim nächsten Mal liest er neu.
      if (!found.settled && jobs.get(file) === read) jobs.delete(file)
      return found.job
    },
    async subagentsOf(ids) {
      const transcriptFiles = ids.flatMap((id) => files.get(id) ?? [])
      if (!transcriptFiles.length) return undefined
      const read = ids.flatMap((id) => [...(subagents.get(id) ?? [])].map(([file, entry]) => readSubagent(file, entry)))
      const found = (await Promise.all(read)).sort((a, b) => a.startedAt - b.startedAt || a.id.localeCompare(b.id))
      // Das ganze Transkript liest die App nur, wenn eine Datei offen lässt, ob
      // ihr Subagent zu Ende ist.
      const someWithoutEnd = found.some(({ meta }) => !meta.ended)
      const endings: Endings = someWithoutEnd ? await endingsIn(transcriptFiles) : new Map()
      return found.map(({ id, meta }) => ({ id, meta, ending: endings.get(id) }))
    }
  }
}
