/**
 * Der Wecker des Wächters: einer je Ordner, auf die früheste Frist, keine
 * Schleife. Dann liest der Wächter neu, auch wenn sonst nichts meldet.
 */
import { limitDeadlines } from '../../shared/autopilot/run-limit'
import type { AbsolutePath } from '../../shared/brands'
import type { AutopilotDependencies } from './watcher-dependencies'

/** Ein gestellter Wecker. */
export interface Wake {
  until: number
  cancel(): void
}

/** Ein beobachteter Ordner, soweit der Wecker ihn braucht. */
interface Sleeper {
  readonly environmentPath: AbsolutePath
  wake?: Wake | undefined
}

type Deadlines = readonly { until: number }[]

export function waker(
  { runs, store, now }: Pick<AutopilotDependencies, 'runs' | 'store' | 'now'>,
  later: NonNullable<AutopilotDependencies['later']>,
  touch: (environmentPath: AbsolutePath) => void
) {
  const limits = ({ environmentPath: root }: Sleeper): Deadlines =>
    limitDeadlines(runs.runs(root), store.config(root), now(), store.memory(root).stopFailures)

  function set(folder: Sleeper, deadlines: Deadlines): void {
    folder.wake?.cancel()
    folder.wake = undefined
    if (deadlines.length === 0) return
    const until = Math.min(...deadlines.map((one) => one.until))
    const cancel = later(Math.max(0, until - now()), () => touch(folder.environmentPath))
    folder.wake = { until, cancel }
  }

  return {
    /** Nach einer Lesung: auf die Fristen der Starts und die Zeitgrenze der offenen Läufe (laufgrenzen/05). */
    set: (folder: Sleeper, starts: Deadlines): void => set(folder, [...starts, ...limits(folder)]),
    /**
     * Nach einer gescheiterten Lesung: Die Zeitgrenze gilt trotzdem weiter. Ein Wecker, der früher klingelt, bleibt;
     * ohne offenen Lauf liest erst die nächste Meldung wieder.
     */
    retry(folder: Sleeper): void {
      const deadlines = limits(folder)
      const first = Math.min(...deadlines.map((one) => one.until))
      const pending = folder.wake && folder.wake.until > now() && folder.wake.until <= first
      if (deadlines.length > 0 && !pending) set(folder, deadlines)
    }
  }
}
