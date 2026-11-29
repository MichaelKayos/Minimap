/**
 * Beobachtet die Transkripte unter `~/.claude/projects/` und hält je Datei
 * fest, was der JSONL-Leser darin gefunden hat. Von den Subagents zählt es die
 * Dateien. Bei der Archiv-Marke meldet es nur die Änderung; auswerten tut sie
 * das Agent SDK.
 */
import { basename, dirname, join } from 'node:path'
import type { HistoryEntry } from '../../shared/session'
import { readHistoryFile } from '../transcript/history'
import { readTranscriptSummary, type TranscriptSummary } from '../transcript/jsonl-reader'
import { watchFolder } from './watch-folder'

export interface SessionSummary extends TranscriptSummary {
  subagentCount?: number
}

export interface TranscriptIndex {
  /** Was die Dateien über eine Session sagen. Ohne Transkript fehlt alles. */
  summaryOf(sessionId: string): Promise<SessionSummary>
  /** Alle Sessions mit einem Transkript im selben Projektordner wie eine dieser. */
  neighboursOf(sessionIds: string[]): string[]
  /** Der ganze Verlauf für die Leseansicht. Ohne Transkript ist er leer. */
  historyOf(sessionId: string): Promise<HistoryEntry[]>
}

interface SessionFile {
  kind: 'transcript' | 'subagent' | 'archive-mark'
  sessionId: string
}

/** `parts` ist der Pfad ab `projects/`, in Teile zerlegt. */
function sessionFileOf(parts: string[]): SessionFile | undefined {
  const [, second = '', third, name = ''] = parts
  // <Projekt>/<Session>.jsonl
  if (parts.length === 2 && second.endsWith('.jsonl')) {
    return { kind: 'transcript', sessionId: basename(second, '.jsonl') }
  }
  // <Projekt>/<Session>/archived.json
  if (parts.length === 3 && third === 'archived.json') {
    return { kind: 'archive-mark', sessionId: second }
  }
  // <Projekt>/<Session>/subagents/agent-<ID>.meta.json
  const isMeta = name.startsWith('agent-') && name.endsWith('.meta.json')
  if (parts.length === 4 && third === 'subagents' && isMeta) {
    return { kind: 'subagent', sessionId: second }
  }
  return undefined
}

/** In diesen Ordnern können solche Dateien liegen. */
function isWatchedFolder(parts: string[]): boolean {
  return parts.length <= 2 || (parts.length === 3 && parts[2] === 'subagents')
}

/**
 * Beginnt zu beobachten. Das Promise ist erfüllt, sobald die vorhandenen
 * Dateien erfasst sind. Danach meldet `changed` jede Änderung.
 */
export async function watchTranscripts(
  claudeDir: string,
  changed: () => void
): Promise<TranscriptIndex> {
  /** Pfad des Transkripts, nach der ID der Session. */
  const files = new Map<string, string>()
  const summaries = new Map<string, Promise<TranscriptSummary>>()
  /** Der Verlauf, nach Pfad des Transkripts. Eine Änderung der Datei verwirft ihn. */
  const histories = new Map<string, Promise<HistoryEntry[]>>()
  /** Die Dateien der Subagents, nach der ID der Session. */
  const subagents = new Map<string, Set<string>>()

  function update(parts: string[], file: string, removed: boolean): boolean {
    const found = sessionFileOf(parts)
    if (!found) return false
    const { kind, sessionId } = found
    if (kind === 'transcript') {
      summaries.delete(file)
      histories.delete(file)
      if (!removed) files.set(sessionId, file)
      else if (files.get(sessionId) === file) files.delete(sessionId)
    } else if (kind === 'subagent') {
      const known = subagents.get(sessionId) ?? new Set<string>()
      // Eine Änderung an einer bekannten Datei ändert die Zahl nicht.
      if (removed ? !known.delete(file) : known.has(file)) return false
      if (!removed) subagents.set(sessionId, known.add(file))
    }
    return true
  }

  await watchFolder(
    join(claudeDir, 'projects'),
    {
      depth: 3,
      ignored: (parts, stats) =>
        (stats.isFile() && !sessionFileOf(parts)) ||
        (stats.isDirectory() && !isWatchedFolder(parts)),
      update
    },
    changed
  )

  return {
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
      let history = histories.get(file)
      if (!history) {
        history = readHistoryFile(file)
        histories.set(file, history)
      }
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
      return { ...(await summary), subagentCount: subagents.get(sessionId)?.size ?? 0 }
    }
  }
}
