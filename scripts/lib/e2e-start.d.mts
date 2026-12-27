import type { EventEmitter } from 'node:events'

export type EndSteps = {
  /** Beendet den Prozess samt Kindern und wartet auf sein Ende. */
  end: () => Promise<void>
  /** Die PIDs, die das Testprofil dieses Laufs noch halten. */
  holders: () => Promise<number[]>
  /** Beendet diese Prozesse hart. */
  kill: (pids: number[]) => Promise<void>
  pause: (ms: number) => Promise<unknown>
}
export type StartSteps<T> = EndSteps & {
  /** Ein Versuch: Prozess starten und auf das erste Fenster warten. */
  start: () => Promise<T>
  /** Eine Zeile für das Ergebnis des Laufs. */
  report: (message: string) => void
}
export declare function isStartTimeout(error: unknown): error is Error
export declare function freeProfile(steps: EndSteps): Promise<boolean>
export declare function startWithRetry<T>(steps: StartSteps<T>): Promise<T>
export declare function withExtraTime<T>(
  clock: { limit: number; set: (ms: number) => void; now?: () => number },
  extra: number,
  run: (keep: () => void) => Promise<T>
): Promise<T>
export declare function launchWithin<T>(
  launch: (timeout: number) => Promise<T>,
  timeout: number,
  target?: EventEmitter
): Promise<T>
