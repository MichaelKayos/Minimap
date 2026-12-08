/**
 * Adapter für den Port `FileWatcher` mit chokidar. Die einzige Stelle, die
 * chokidar importiert.
 *
 * chokidar folgt einer Wurzel nicht verlässlich, die erst später entsteht,
 * verschwindet oder ersetzt wird (geprüft mit chokidar 6.0.0: Bei Tiefe 0 meldet
 * ein Wächter im neu angelegten Ordner nichts mehr). Darum sieht der Adapter
 * selbst nach der Wurzel: bei jedem Ereignis, das sie betreffen kann, und
 * sonst alle `checkMs`. Hat sie sich geändert, beobachtet ein neuer Wächter, und
 * es kommt `rescan`.
 */
import { realpath, stat } from 'node:fs/promises'
import { isAbsolute, join, relative, sep } from 'node:path'
import { watch as watchWithChokidar, type FSWatcher } from 'chokidar'
import { ruleKeeps, type FileWatcher, type WatchEvent } from '../../ports/file-watcher'

/** So oft sieht der Adapter nach, ob die Wurzel noch dieselbe ist. */
const CHECK_MS = 2_000

/** Was die Wurzel gerade ist. Ändert sich `key`, ist es eine andere. */
interface RootState {
  key: string
  /** Der Pfad ohne Verweise. Fehlt, wenn es die Wurzel nicht gibt. */
  real?: string
  isFile: boolean
}

async function rootState(root: string): Promise<RootState> {
  try {
    const real = await realpath(root)
    const info = await stat(real)
    return { key: `${info.dev}:${info.ino}:${real}`, real, isFile: !info.isDirectory() }
  } catch {
    return { key: 'missing', isFile: false }
  }
}

const messageOf = (error: unknown): string => (error instanceof Error ? error.message : String(error))

export function chokidarFileWatcher({ checkMs = CHECK_MS }: { checkMs?: number } = {}): FileWatcher {
  return {
    watch(root, rule, on) {
      let closed = false
      let readySent = false
      let state: RootState | undefined
      let watcher: FSWatcher | undefined
      let checking = false
      let checkAgain = false

      const emit = (event: WatchEvent): void => {
        if (!closed) on(event)
      }
      /** Der Pfad ab der Wurzel in Teilen; `[]` ist die Wurzel, `undefined` liegt außerhalb. */
      const partsOf = (path: string): string[] | undefined => {
        const rel = relative(root, path)
        if (rel === '') return []
        if (rel === '..' || rel.startsWith(`..${sep}`) || isAbsolute(rel)) return undefined
        return rel.split(sep)
      }

      function start(next: RootState): void {
        void watcher?.close()
        const base = next.real ?? root
        /** chokidar meldet Pfade unter `base`; die Aufrufer kennen sie unter `root`. */
        const toRoot = (path: string): string =>
          base !== root && (path === base || path.startsWith(`${base}${sep}`)) ? root + path.slice(base.length) : path
        const current = watchWithChokidar(base, {
          depth: rule.depth,
          ignoreInitial: true,
          followSymlinks: rule.followLinks ?? false,
          // Sonst verschweigt chokidar Dateien wie `.swp`.
          atomic: false,
          ignored: (path) => {
            const parts = partsOf(toRoot(path))
            return !!parts?.length && !ruleKeeps(rule, parts)
          }
        })
        watcher = current
        const live = (): boolean => watcher === current && !closed
        const seen = (path: string): void => {
          if (!live()) return
          const mapped = toRoot(path)
          const parts = partsOf(mapped)
          // Außerhalb oder die Wurzel selbst: Vielleicht ist sie erschienen, verschwunden oder ersetzt.
          if (!parts?.length) void check()
          if (parts === undefined) return
          if (next.isFile) emit({ kind: 'touched', path: root })
          else if (!parts.length || ruleKeeps(rule, parts)) emit({ kind: 'touched', path: mapped })
        }
        current
          .on('all', (_event, path) => seen(path))
          // Auch die rohen Ereignisse: Wird etwa eine Datei rasch durch einen
          // gleichnamigen Ordner ersetzt, meldet chokidar sonst nichts.
          .on('raw', (_event, name, details) => {
            const watched = (details as { watchedPath?: unknown } | undefined)?.watchedPath
            if (typeof name === 'string' && typeof watched === 'string') seen(join(watched, name))
          })
          .on('ready', () => {
            if (!live()) return
            emit(readySent ? { kind: 'rescan' } : { kind: 'ready' })
            readySent = true
          })
          .on('error', (error) => {
            if (live()) emit({ kind: 'error', message: messageOf(error) })
          })
      }

      /** Immer nur einmal zur Zeit; was währenddessen kam, prüft sie danach. */
      async function check(): Promise<void> {
        if (checking) {
          checkAgain = true
          return
        }
        checking = true
        try {
          do {
            checkAgain = false
            const next = await rootState(root)
            if (closed) return
            if (next.key !== state?.key) {
              state = next
              start(next)
            }
          } while (checkAgain)
        } finally {
          checking = false
        }
      }

      void check()
      const timer = setInterval(() => void check(), checkMs)
      return {
        close() {
          closed = true
          clearInterval(timer)
          void watcher?.close()
          watcher = undefined
        }
      }
    }
  }
}

/** Der Wächter der App. */
export const fileWatcher = chokidarFileWatcher()
