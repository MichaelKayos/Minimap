/** Beobachtet einen Ordner von Claude, auch wenn es ihn noch nicht gibt. */
import type { BigIntStats, Stats } from 'node:fs'
import { readdir, stat } from 'node:fs/promises'
import { join, relative, sep } from 'node:path'
import { ruleKeeps, type FileWatch, type FileWatcher, type WatchRule } from '../../ports/file-watcher'
import type { Logger } from '../../ports/logger'
import { fileWatcher } from '../chokidar/file-watcher'

/** Die Angaben zu einer Datei. Tests geben auch BigIntStats. */
export type WatchedStats = Stats | BigIntStats

interface FolderWatch<Change> {
  /** Was beobachtet und beim Durchgehen gelesen wird. */
  rule: WatchRule
  /** Nimmt eine Datei auf. `false`: Der beobachtete Stand bleibt gleich. `parts` ist der Pfad ab dem Ordner, in Teile zerlegt. */
  update(parts: string[], file: string, removed: boolean, stats?: WatchedStats): Change | false
}

/** Woran sich zeigt, dass sich eine Datei geändert hat. */
const markOf = (stats: Stats): string => `${stats.dev}:${stats.ino}:${stats.size}:${stats.mtimeMs}`

/**
 * Beginnt zu beobachten. Das Promise ist erfüllt, sobald die vorhandenen
 * Dateien erfasst sind. Danach meldet `changed` jede Änderung, bis `close()`
 * des Griffs.
 */
export function watchFolder<Change>(
  root: string,
  folder: FolderWatch<Change>,
  changed: (change?: Change) => void,
  logger: Logger,
  watcher: FileWatcher = fileWatcher
): Promise<FileWatch> {
  return new Promise((resolve) => {
    let closed = false
    /** Ab `ready` zählen die Meldungen des Wächters; davor erfasst der Durchgang alles. */
    let watching = false
    /** Je erfasster Datei ihr Stand. Meldet der Wächter sie ohne Änderung, bleibt alles, wie es ist. */
    const known = new Map<string, string>()
    /** Eins nach dem anderen, damit kein älterer Stand einen neueren überholt. */
    let queue = Promise.resolve()
    const serially = (job: () => Promise<void>): void => {
      if (closed) return
      queue = queue.then(job).catch((error: unknown) => logger.error(`Beobachten von ${root}`, error))
    }
    const partsOf = (path: string): string[] => relative(root, path).split(sep)
    /** Wie bisher: Ein Projektordner kann ein Verweis sein. */
    const rule: WatchRule = { ...folder.rule, followLinks: true }

    /** Nimmt eine Datei auf, wenn sie sich geändert hat. */
    async function look(file: string, notify: boolean): Promise<void> {
      const stats = await stat(file).catch(() => undefined)
      // Ein Verweis auf einen Ordner ist keine Datei.
      if (stats?.isDirectory()) return
      const mark = stats ? markOf(stats) : undefined
      if (mark === known.get(file)) return
      if (mark) known.set(file, mark)
      else known.delete(file)
      const change = folder.update(partsOf(file), file, !stats, stats)
      if (change !== false && notify && !closed) changed(change)
    }

    /** Die Dateien unter `from` nach der Regel. */
    async function filesUnder(from: string): Promise<string[]> {
      const entries = await readdir(from, { withFileTypes: true }).catch(() => [])
      const found = await Promise.all(
        entries.map(async (entry) => {
          const path = join(from, entry.name)
          if (!ruleKeeps(rule, partsOf(path))) return []
          // Ein Verweis zählt wie sein Ziel. Die Tiefe der Regel begrenzt auch Ringe.
          const isFolder = entry.isSymbolicLink()
            ? await stat(path).then(
                (info) => info.isDirectory(),
                () => false
              )
            : entry.isDirectory()
          if (isFolder) return filesUnder(path)
          return entry.isFile() || entry.isSymbolicLink() ? [path] : []
        })
      )
      return found.flat()
    }

    /** Geht durch den Ordner. Was fehlt, ist entfernt. */
    async function scan(under: string, notify: boolean): Promise<void> {
      const found = await filesUnder(under)
      const present = new Set(found)
      const prefix = under === root ? '' : `${under}${sep}`
      const gone = [...known.keys()].filter((file) => file.startsWith(prefix) && !present.has(file))
      await Promise.all([...found, ...gone].map((file) => look(file, notify)))
    }

    /** Eine Meldung des Wächters: eine Datei, oder ein Ordner, der kam oder ging. */
    async function touched(path: string): Promise<void> {
      const stats = await stat(path).catch(() => undefined)
      if (stats?.isDirectory()) return scan(path, true)
      await look(path, true)
      if (!stats) {
        // Ein entfernter Ordner nimmt seine Dateien mit.
        const prefix = `${path}${sep}`
        await Promise.all([...known.keys()].filter((file) => file.startsWith(prefix)).map((file) => look(file, true)))
      }
    }

    /** Der Griff des Wächters, aufbewahrt fürs Beenden. */
    const attached = watcher.watch(root, rule, (event) => {
      switch (event.kind) {
        case 'ready':
          watching = true
          // Erst jetzt durchgehen: Was sich danach ändert, meldet der Wächter.
          serially(async () => {
            try {
              await scan(root, false)
            } finally {
              resolve(handle)
            }
          })
          break
        case 'rescan':
          // Ereignisse können verloren sein, etwa weil der Ordner erst jetzt entstand: alles neu.
          serially(async () => {
            await scan(root, false)
            if (!closed) changed()
          })
          break
        case 'touched':
          if (watching && event.path !== root) serially(() => touched(event.path))
          break
        case 'error':
          logger.error(`Beobachten von ${root}`, event.message)
          break
      }
    })
    const handle: FileWatch = {
      close() {
        closed = true
        attached.close()
      }
    }
  })
}
