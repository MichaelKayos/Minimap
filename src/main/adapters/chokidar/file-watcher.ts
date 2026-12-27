/**
 * Adapter für den Port `FileWatcher` mit chokidar. Die einzige Stelle, die
 * chokidar importiert.
 *
 * chokidar folgt einer Wurzel nicht verlässlich, die erst später entsteht,
 * verschwindet oder ersetzt wird (geprüft mit chokidar 6.0.0: Bei Tiefe 0 meldet
 * ein Wächter im neu angelegten Ordner nichts mehr). Darum sieht der Adapter
 * selbst nach der Wurzel: bei jedem Ereignis, das sie betreffen kann, und alle
 * `checkMs`, aber nur, solange sie fehlt oder ein Fehler anliegt. Im Leerlauf
 * fragt er das Dateisystem nicht (performance/01). Hat sich die Wurzel geändert
 * oder gab es einen Fehler, beobachtet ein neuer Wächter, und es kommt `rescan`.
 */
import { realpath, stat } from 'node:fs/promises'
import { basename, isAbsolute, join, relative, sep } from 'node:path'
import { watch as watchWithChokidar, type FSWatcher } from 'chokidar'
import { ruleKeeps, type FileWatcher, type WatchEvent } from '../../ports/file-watcher'
import type { PlatformId } from '../../ports/host-platform'
import { platform as host } from '../platform'

/** So oft sieht der Adapter nach der Wurzel, solange sie fehlt oder ein Fehler anlag. */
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

/**
 * Unter Windows bleibt eine Datei, die gelöscht wird, solange noch ein Griff offen ist, kurz „Löschen ausstehend“;
 * `lstat` antwortet dann mit `EPERM` statt `ENOENT` (testarchitektur/89). Das ist ein verschwindender Eintrag, kein
 * Fehler: Der Wächter hängt trotzdem neu an und meldet `rescan`, nur ohne `error`.
 */
const vanishing = (error: unknown, platform: PlatformId): boolean =>
  platform === 'win32' &&
  error instanceof Error &&
  (error as NodeJS.ErrnoException).code === 'EPERM' &&
  (error as NodeJS.ErrnoException).syscall === 'lstat'

export function chokidarFileWatcher({
  checkMs = CHECK_MS,
  platform = host.id
}: { checkMs?: number; platform?: PlatformId } = {}): FileWatcher {
  return {
    watch(root, rule, on) {
      let closed = false
      let readySent = false
      let state: RootState | undefined
      let watcher: FSWatcher | undefined
      let checking = false
      let checkAgain = false
      /** Der Wächter meldete einen Fehler: beim nächsten Nachsehen neu anhängen. */
      let failed = false
      /** Läuft nur, solange die Wurzel fehlt oder ein Fehler anliegt. */
      let timer: NodeJS.Timeout | undefined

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
      /** Später noch einmal nachsehen; ein Zeitgeber zur Zeit. */
      const later = (): void => {
        if (closed || timer) return
        timer = setTimeout(() => {
          timer = undefined
          void check()
        }, checkMs)
      }

      function start(next: RootState): void {
        void watcher?.close()
        failed = false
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
            if (!live()) return
            const watched = (details as { watchedPath?: unknown } | undefined)?.watchedPath
            if (typeof name !== 'string' || name === '' || typeof watched !== 'string') {
              // Ohne Namen ist offen, was sich getan hat: Ereignisse können verloren sein.
              emit({ kind: 'rescan' })
              void check()
              return
            }
            // Unter Linux kommt so ein Ereignis am beobachteten Ordner selbst, etwa
            // wenn ein anderer Ordner an seine Stelle umbenannt wird.
            if (watched === base && name === basename(base)) void check()
            seen(join(watched, name))
          })
          .on('ready', () => {
            if (!live()) return
            emit(readySent ? { kind: 'rescan' } : { kind: 'ready' })
            readySent = true
          })
          .on('error', (error) => {
            if (!live()) return
            if (!vanishing(error, platform)) emit({ kind: 'error', message: messageOf(error) })
            // Was der Wächter danach noch meldet, ist ungewiss: neu anhängen,
            // nicht sofort, damit ein bleibender Fehler nicht im Kreis läuft.
            failed = true
            later()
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
            if (next.key !== state?.key || failed) {
              state = next
              start(next)
            }
          } while (checkAgain)
        } finally {
          checking = false
        }
        // Fehlt die Wurzel, meldet chokidar nicht verlässlich, wenn sie entsteht.
        if (state?.key === 'missing') later()
      }

      void check()
      return {
        close() {
          closed = true
          clearTimeout(timer)
          timer = undefined
          void watcher?.close()
          watcher = undefined
        }
      }
    }
  }
}

/** Der Wächter der App; ihn bekommt nur der Verteiler (`createWatchHubs`, architecture/137). */
export const fileWatcher = chokidarFileWatcher()

/** Der Pfad ohne Verweise für den Verteiler; `undefined`, wenn es ihn nicht gibt. */
export async function realPathOf(path: string): Promise<string | undefined> {
  try {
    return await realpath(path)
  } catch {
    return undefined
  }
}
