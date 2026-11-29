/** Beobachtet einen Ordner von Claude, auch wenn es ihn noch nicht gibt. */
import { existsSync, type Stats } from 'node:fs'
import { relative, sep } from 'node:path'
import { watch } from 'chokidar'

/** So oft sieht die App nach, ob es den Ordner inzwischen gibt. */
const FOLDER_CHECK_MS = 2_000

export interface FolderWatch {
  depth: number
  /** Was gar nicht erst beobachtet wird. `parts` ist der Pfad ab dem Ordner, in Teile zerlegt. */
  ignored(parts: string[], stats: Stats): boolean
  /** Nimmt eine neue, geänderte oder gelöschte Datei auf. `true`, wenn sich dadurch etwas ändert. */
  update(parts: string[], file: string, removed: boolean): boolean
}

/**
 * Beginnt zu beobachten. Das Promise ist erfüllt, sobald die vorhandenen
 * Dateien erfasst sind. Danach meldet `changed` jede Änderung.
 */
export function watchFolder(root: string, folder: FolderWatch, changed: () => void): Promise<void> {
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
      const update = (file: string, removed: boolean): void => {
        if (folder.update(partsOf(file), file, removed) && ready) changed()
      }
      watcher.on('add', (file) => update(file, false))
      watcher.on('change', (file) => update(file, false))
      watcher.on('unlink', (file) => update(file, true))
      watcher.on('error', (error) => console.error(`Beobachten von ${root}:`, error))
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
