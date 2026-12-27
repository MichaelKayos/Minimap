/**
 * Ein Wächter je offener Umgebung für `files.changed` (erweiterungen/20, ADR 0027): Er beobachtet den Ordner der
 * Umgebung bis zur Tiefe `ENVIRONMENT_DEPTH`, ohne `.git`, `node_modules`, `.claude` (Claude Code: Worktrees,
 * Einstellungen) und `.minimap` (Ordner der App) samt Inhalt. Gelesen wird hier nichts. Er meldet die Wurzel beim
 * Verteiler an (`anchor`, architecture/137) und ist dort ein Verbraucher wie Explorer, Board und Studio: Alle hängen
 * am einen Wächter der Umgebung; die Ausnahmen oben gelten nur für `files.changed`.
 *
 * Gebündelt wie beim Explorer (Q34): Die erste Meldung startet die Sammelzeit `COLLECT_MS`, danach geht je Ordner,
 * in dem sich etwas tat, ein Ereignis. Sind es mehr als `FOLDERS_PER_BATCH` Ordner oder kam ein `rescan`, geht eines
 * mit `folder: ''`: alles neu lesen. Zwei Fenster derselben Umgebung teilen sich den Wächter; er endet mit dem letzten.
 */
import { dirname, relative, sep } from 'node:path'
import { childEntry, ROOT_ENTRY, type AbsolutePath, type EntryPath } from '../../shared/brands'
import { collect } from '../../shared/util/collect'
import { ENVIRONMENT_DEPTH, ENVIRONMENT_SKIP } from '../../shared/environment/watch-scope'
import type { Disposable } from '../ports/disposable'
import type { EventSink } from '../ports/event-sink'
import type { FileWatch, FileWatcher, WatchEvent, WatchRule } from '../ports/file-watcher'
import type { Logger } from '../ports/logger'

export { ENVIRONMENT_DEPTH, ENVIRONMENT_SKIP }

/** So lange sammelt er Meldungen, bevor die Ereignisse gehen. */
export const COLLECT_MS = 250

/** So viele Ordner meldet er höchstens einzeln je Sammelzeit; darüber einmal die ganze Umgebung. */
export const FOLDERS_PER_BATCH = 20

const RULE: WatchRule = { depth: ENVIRONMENT_DEPTH, skip: ENVIRONMENT_SKIP }

/** Der ganze Ordner der Umgebung. */
const EVERYTHING = ROOT_ENTRY

interface EnvironmentWatchParts {
  watcher: FileWatcher
  events: Pick<EventSink, 'publish'>
  log: Pick<Logger, 'error'>
}

/** Der Ordner des Eintrags `path` relativ zur Umgebung, mit `/`; die Wurzel selbst ergibt alles. */
function folderOf(root: string, path: string): EntryPath {
  const rel = relative(root, path)
  if (rel === '' || rel.startsWith('..')) return EVERYTHING
  const folder = dirname(rel)
  // Ein Name, der kein Eintrag sein kann, meldet die ganze Umgebung.
  return folder === '.' ? EVERYTHING : (childEntry(EVERYTHING, ...folder.split(sep)) ?? EVERYTHING)
}

/** Ein Wächter für eine Umgebung, solange mindestens ein Fenster sie zeigt. */
function watchEnvironment(environment: AbsolutePath, { watcher, events, log }: EnvironmentWatchParts): FileWatch {
  const folders = new Set<EntryPath>()
  let everything = false
  const collector = collect(COLLECT_MS, () => {
    const all = everything || folders.size > FOLDERS_PER_BATCH
    const batch = all ? [EVERYTHING] : [...folders].sort()
    folders.clear()
    everything = false
    for (const folder of batch) events.publish('files.changed', { environment, folder })
  })
  const watch = watcher.watch(
    environment,
    RULE,
    (event: WatchEvent) => {
      if (event.kind === 'error') return log.error(`Beobachten der Umgebung ${environment}`, event.message)
      if (event.kind === 'ready') return
      if (event.kind === 'rescan') everything = true
      else folders.add(folderOf(environment, event.path))
      collector.touch()
    },
    { environment, owner: 'files.changed' }
  )
  return {
    close() {
      collector.cancel()
      watch.close()
    }
  }
}

export function createEnvironmentWatch(parts: EnvironmentWatchParts) {
  const open = new Map<AbsolutePath, { anchor: Disposable | undefined; watch: FileWatch; count: number }>()
  return {
    /** Ein Fenster zeigt die Umgebung; das Ergebnis beendet seinen Anteil. */
    open(environment: AbsolutePath): Disposable {
      // Erst die Wurzel anmelden: Wer darunter beobachtet, hängt dann am einen Wächter dieser Umgebung (architecture/137).
      const current = open.get(environment) ?? {
        anchor: parts.watcher.anchor?.(environment),
        watch: watchEnvironment(environment, parts),
        count: 0
      }
      current.count += 1
      open.set(environment, current)
      let released = false
      return {
        dispose() {
          if (released) return
          released = true
          current.count -= 1
          if (current.count > 0) return
          current.watch.close()
          current.anchor?.dispose()
          open.delete(environment)
        }
      }
    },
    /** Beim Abbau der App: alle Wächter enden. */
    dispose(): void {
      for (const { watch, anchor } of open.values()) {
        watch.close()
        anchor?.dispose()
      }
      open.clear()
    }
  }
}
