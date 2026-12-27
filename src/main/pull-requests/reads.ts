/**
 * Abrufe bei der Plattform, die ein Fenster abbrechen kann (azure-devops/12). Mehrere laufen nebeneinander, denn
 * Übersicht, Arbeitsstand und Entwurf lesen Details unabhängig; `cancel` trifft nur die mit demselben Schlüssel.
 */
import type { Disposable } from '../ports/disposable'

interface Reads extends Disposable {
  /** `window`: Das Fenster, das abruft, ist zu Ende. */
  run<T>(key: string, window: AbortSignal, read: (signal: AbortSignal) => Promise<T>): Promise<T>
  cancel(key: string): void
}

export function createReads(): Reads {
  const running = new Set<{ key: string; controller: AbortController }>()
  return {
    async run(key, window, read) {
      const own = { key, controller: new AbortController() }
      running.add(own)
      try {
        return await read(AbortSignal.any([own.controller.signal, window]))
      } finally {
        running.delete(own)
      }
    },
    cancel(key) {
      for (const read of running) if (read.key === key) read.controller.abort()
    },
    dispose() {
      for (const { controller } of running) controller.abort()
    }
  }
}
