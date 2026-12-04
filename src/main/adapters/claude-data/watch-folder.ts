/** Beobachtet einen Ordner von Claude, auch wenn es ihn noch nicht gibt. */
import { existsSync, type BigIntStats, type Stats } from 'node:fs'
import { relative, sep } from 'node:path'
import { watch } from 'chokidar'
import type { Logger } from '../../ports/logger'

/** So oft sieht die App nach, ob es den Ordner inzwischen gibt. */
const FOLDER_CHECK_MS = 2_000

/** Beim ersten Scan kann Chokidar unter Windows BigIntStats melden. */
export type WatchedStats = Stats | BigIntStats

export interface FolderWatch<Change> {
  depth: number
  /** Was gar nicht erst beobachtet wird. `parts` ist der Pfad ab dem Ordner, in Teile zerlegt. */
  ignored(parts: string[], stats: WatchedStats): boolean
  /** Nimmt eine Datei auf. `false`: Der beobachtete Stand bleibt gleich. */
  update(parts: string[], file: string, removed: boolean, stats?: WatchedStats): Change | false
}

/**
 * Beginnt zu beobachten. Das Promise ist erfüllt, sobald die vorhandenen
 * Dateien erfasst sind. Danach meldet `changed` jede Änderung.
 */
export function watchFolder<Change>(
  root: string,
  folder: FolderWatch<Change>,
  changed: (change?: Change) => void,
  logger: Logger
): Promise<void> {
  return new Promise((resolve) => {
    let ready = false
    const finish = (): void => {
      ready = true
      resolve()
    }
    const startWatching = (): void => {
      const partsOf = (path: string): string[] => relative(root, path).split(sep)
      const watcher = watch(root, {
        depth: folder.depth,
        ignored: (path, stats) => !!stats && folder.ignored(partsOf(path), stats)
      })
      const update = (file: string, removed: boolean, stats?: WatchedStats): void => {
        const change = folder.update(partsOf(file), file, removed, stats)
        if (change !== false && ready) changed(change)
      }
      watcher.on('add', (file, stats) => update(file, false, stats))
      watcher.on('change', (file, stats) => update(file, false, stats))
      watcher.on('unlink', (file) => update(file, true))
      watcher.on('error', (error) => logger.error(`Beobachten von ${root}`, error))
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
