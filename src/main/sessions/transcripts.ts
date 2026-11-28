/**
 * Beobachtet die Transkripte unter `~/.claude/projects/` und hält je Datei
 * fest, was der JSONL-Leser darin gefunden hat. Von den Subagents zählt es die
 * Dateien.
 */
import { existsSync } from 'node:fs'
import { basename, join, relative, sep } from 'node:path'
import { watch } from 'chokidar'
import { readTranscriptSummary, type TranscriptSummary } from '../transcript/jsonl-reader'

/** So oft sieht die App nach, ob es den Ordner inzwischen gibt. */
const FOLDER_CHECK_MS = 2_000

export interface SessionSummary extends TranscriptSummary {
  subagentCount?: number
}

export interface TranscriptIndex {
  /** Was die Dateien über eine Session sagen. Ohne Transkript fehlt alles. */
  summaryOf(sessionId: string): Promise<SessionSummary>
}

interface SessionFile {
  kind: 'transcript' | 'subagent'
  sessionId: string
}

/** `parts` ist der Pfad ab `projects/`, in Teile zerlegt. */
function sessionFileOf(parts: string[]): SessionFile | undefined {
  const [, second = '', folder, name = ''] = parts
  // <Projekt>/<Session>.jsonl
  if (parts.length === 2 && second.endsWith('.jsonl')) {
    return { kind: 'transcript', sessionId: basename(second, '.jsonl') }
  }
  // <Projekt>/<Session>/subagents/agent-<ID>.meta.json
  const isMeta = name.startsWith('agent-') && name.endsWith('.meta.json')
  if (parts.length === 4 && folder === 'subagents' && isMeta) {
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
export function watchTranscripts(claudeDir: string, changed: () => void): Promise<TranscriptIndex> {
  const root = join(claudeDir, 'projects')
  /** Pfad des Transkripts, nach der ID der Session. */
  const files = new Map<string, string>()
  const summaries = new Map<string, Promise<TranscriptSummary>>()
  /** Die Dateien der Subagents, nach der ID der Session. */
  const subagents = new Map<string, Set<string>>()
  const index: TranscriptIndex = {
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

  return new Promise((resolve) => {
    let ready = false
    const finish = (): void => {
      ready = true
      resolve(index)
    }
    const startWatching = (): void => {
      const partsOf = (path: string): string[] => relative(root, path).split(sep)
      const watcher = watch(root, {
        depth: 3,
        ignored: (path, stats) =>
          (stats?.isFile() === true && !sessionFileOf(partsOf(path))) ||
          (stats?.isDirectory() === true && !isWatchedFolder(partsOf(path)))
      })
      const update = (file: string, removed: boolean): void => {
        const found = sessionFileOf(partsOf(file))
        if (!found) return
        const { kind, sessionId } = found
        if (kind === 'transcript') {
          summaries.delete(file)
          if (!removed) files.set(sessionId, file)
          else if (files.get(sessionId) === file) files.delete(sessionId)
        } else {
          const known = subagents.get(sessionId) ?? new Set<string>()
          // Eine Änderung an einer bekannten Datei ändert die Zahl nicht.
          if (removed ? !known.delete(file) : known.has(file)) return
          if (!removed) subagents.set(sessionId, known.add(file))
        }
        if (ready) changed()
      }
      watcher.on('add', (file) => update(file, false))
      watcher.on('change', (file) => update(file, false))
      watcher.on('unlink', (file) => update(file, true))
      watcher.on('error', (error) => console.error('Beobachten der Transkripte:', error))
      watcher.on('ready', () => {
        // Entstand der Ordner erst jetzt, ist alles darin neu.
        if (ready) changed()
        else finish()
      })
    }

    if (existsSync(root)) return startWatching()
    // chokidar meldet in einem Ordner, der erst später entsteht, keine Dateien.
    finish()
    const check = setInterval(() => {
      if (!existsSync(root)) return
      clearInterval(check)
      startWatching()
    }, FOLDER_CHECK_MS)
  })
}
