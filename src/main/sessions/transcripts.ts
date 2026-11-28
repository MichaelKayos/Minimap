/**
 * Beobachtet die Transkripte unter `~/.claude/projects/` und hält je Datei
 * fest, was der JSONL-Leser darin gefunden hat.
 */
import { existsSync } from 'node:fs'
import { basename, join, relative, sep } from 'node:path'
import { watch } from 'chokidar'
import { readTranscriptSummary, type TranscriptSummary } from '../transcript/jsonl-reader'

/** So oft sieht die App nach, ob es den Ordner inzwischen gibt. */
const FOLDER_CHECK_MS = 2_000

export interface TranscriptIndex {
  /** Model und letzte Nachricht einer Session. Ohne Transkript fehlt beides. */
  summaryOf(sessionId: string): Promise<TranscriptSummary>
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
  const index: TranscriptIndex = {
    summaryOf(sessionId) {
      const file = files.get(sessionId)
      if (!file) return Promise.resolve({})
      let summary = summaries.get(file)
      if (!summary) {
        summary = readTranscriptSummary(file)
        summaries.set(file, summary)
      }
      return summary
    }
  }

  return new Promise((resolve) => {
    let ready = false
    const finish = (): void => {
      ready = true
      resolve(index)
    }
    const startWatching = (): void => {
      const watcher = watch(root, {
        // Nur projects/<Projekt>/<Session>.jsonl. Tiefer liegen Subagents.
        depth: 1,
        ignored: (path, stats) =>
          (stats?.isFile() === true && !path.endsWith('.jsonl')) ||
          (stats?.isDirectory() === true && relative(root, path).split(sep).length > 1)
      })
      const update = (file: string, removed: boolean): void => {
        if (!file.endsWith('.jsonl')) return
        const sessionId = basename(file, '.jsonl')
        summaries.delete(file)
        if (!removed) files.set(sessionId, file)
        else if (files.get(sessionId) === file) files.delete(sessionId)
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
