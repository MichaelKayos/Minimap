/**
 * Je Ordner höchstens ein Vorgang, über alle Fenster: die Prüfung einer Verbindung oder ein Abruf. Wer ihn abbricht,
 * wartet, bis er zu Ende ist; mit der Erweiterung enden alle.
 */
import type { AbsolutePath } from '../../shared/brands'
import type { Disposable } from '../ports/disposable'

interface Task<About> {
  about: About
  controller: AbortController
  /** Fertig, gleich wie es ausging. */
  ended: Promise<unknown>
}

interface FolderTasks<About> extends Disposable {
  /** Was über den laufenden Vorgang bekannt ist; `undefined`, wenn keiner läuft. */
  of(root: AbsolutePath): About | undefined
  /**
   * Beginnt `run`; `undefined`, wenn im Ordner schon etwas läuft. Endet auch mit `window`. `after` folgt, sobald der
   * Vorgang nicht mehr als laufend gilt, und gehört noch zu ihm.
   */
  start<T>(
    root: AbsolutePath,
    about: About,
    window: AbortSignal | undefined,
    run: (signal: AbortSignal) => Promise<T>,
    after?: () => Promise<void>
  ): Promise<T> | undefined
  cancel(root: AbsolutePath): Promise<void>
}

export function createFolderTasks<About extends object>(): FolderTasks<About> {
  const running = new Map<AbsolutePath, Task<About>>()
  return {
    of: (root) => running.get(root)?.about,

    start(root, about, window, run, after) {
      if (running.has(root)) return undefined
      const controller = new AbortController()
      const task: Task<About> = { about, controller, ended: Promise.resolve() }
      running.set(root, task)
      const signal = window ? AbortSignal.any([controller.signal, window]) : controller.signal
      const whole = async () => {
        try {
          return await run(signal)
        } finally {
          running.delete(root)
          await after?.()
        }
      }
      const work = whole()
      task.ended = work.catch(() => undefined)
      return work
    },

    async cancel(root) {
      const task = running.get(root)
      task?.controller.abort()
      await task?.ended
    },

    dispose() {
      for (const { controller } of running.values()) controller.abort()
    }
  }
}
