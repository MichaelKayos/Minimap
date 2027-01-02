/**
 * Ein Job-Objekt je Terminal unter Windows (terminal/25, ADR 0018), aus dem
 * eigenen Addon `native/job-object/`. Läuft im Helfer (`process.ts`). Mit dem
 * mitgelieferten ConPTY schließt node-pty nur die Pseudokonsole; was sich von
 * ihr gelöst hat (etwa ein Kind mit `detached`), lebt weiter. Im Job-Objekt
 * gehört jedes Kind dazu, das der Prozess nach der Aufnahme startet.
 */
import { isRecord } from '../../../../shared/util/as-object'

/** Was der Helfer vom Addon braucht. Wirft nie. */
export interface ProcessJobs {
  /** Nimmt `pid` in ein eigenes Job-Objekt. Ohne Erfolg: der Fehlercode von Windows. */
  contain(pid: number): { job: ContainedJob } | { error: number }
}

/** Ein Prozess im Job, wie das Addon ihn nennt: `name` ist der Pfad des Programms. */
export interface JobProcess {
  pid: number
  ppid?: number
  name: string
}

export interface ContainedJob {
  /** Die Prozesse im Job; `undefined`, wenn die Abfrage scheitert. Ohne Befehlszeile. */
  processes(): readonly JobProcess[] | undefined
  /** Beendet jeden Prozess im Job hart und gibt ihn frei. */
  terminate(): void
  /** Beendet die Prozesse ohne den Nachweis über den Job aufzugeben. */
  signal?(): void
  /** Gibt den Job frei; was noch läuft, läuft weiter. */
  release(): void
}

/** Warum es kein Job-Objekt gibt; die Terminals laufen dann wie vor terminal/25. */
export type JobsUnavailable = { reason: 'no-path' | 'unloadable' | 'unexpected-shape'; detail: string }

interface Addon {
  contain(pid: number): unknown
  signal?(job: number): unknown
  terminate(job: number): unknown
  release(job: number): unknown
  processes(job: number): unknown
}

function isAddon(value: unknown): value is Addon {
  return (
    isRecord(value) &&
    ['contain', 'terminate', 'release', 'processes'].every((name) => typeof value[name] === 'function')
  )
}

/** Das Ergebnis von `contain` im Addon: `{ job }` oder `{ error }`, je eine Zahl. */
function numberAt(value: unknown, key: 'job' | 'error'): number | undefined {
  const found = isRecord(value) ? value[key] : undefined
  return typeof found === 'number' ? found : undefined
}

/** `load`: etwa `createRequire(…)`; wirft, wenn die Datei fehlt oder nicht lädt. */
export function loadProcessJobs(
  path: string | undefined,
  load: (path: string) => unknown
): { jobs: ProcessJobs } | JobsUnavailable {
  if (!path) return { reason: 'no-path', detail: 'Kein Pfad zum Addon' }
  let addon: unknown
  try {
    addon = load(path)
  } catch (error) {
    return { reason: 'unloadable', detail: `${path}: ${String(error)}` }
  }
  if (!isAddon(addon)) return { reason: 'unexpected-shape', detail: path }
  return { jobs: processJobs(addon) }
}

function processJobs(addon: Addon): ProcessJobs {
  return {
    contain(pid) {
      const result = addon.contain(pid)
      const job = numberAt(result, 'job')
      if (job === undefined) return { error: numberAt(result, 'error') ?? -1 }
      return {
        job: {
          processes: () => jobProcesses(addon.processes(job)),
          signal: () => void addon.signal?.(job),
          terminate: () => void addon.terminate(job),
          release: () => void addon.release(job)
        }
      }
    }
  }
}

/** Die Antwort von `processes` im Addon; was nicht passt, fällt weg. Keine Liste: `undefined`. */
function jobProcesses(value: unknown): readonly JobProcess[] | undefined {
  if (!Array.isArray(value)) return undefined
  return value.flatMap((item: unknown) => {
    if (!isRecord(item) || typeof item['pid'] !== 'number' || typeof item['name'] !== 'string') return []
    const ppid = item['ppid']
    return [{ pid: item['pid'], ...(typeof ppid === 'number' && { ppid }), name: item['name'] }]
  })
}
