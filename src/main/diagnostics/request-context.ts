/**
 * Die Kennung des laufenden Vorgangs (architecture/120): Der Router vergibt je Anfrage
 * und Nachricht eine und führt den Handler in `run` aus; das Protokoll fragt
 * `current` und schreibt sie in jede Zeile, auch nach `await`. Kein Zustand auf
 * Modulebene: `app/compose.ts` legt den Kontext einmal an.
 *
 * Lang lebende Arbeit, die in einer Anfrage beginnt (das Messen des
 * Systemmonitors, eine PTY mit Zeitgebern und Socket), erbte die Kennung sonst
 * bis zu ihrem Ende. Sie startet darum über `outsideRequests`.
 */
import { AsyncLocalStorage, AsyncResource } from 'node:async_hooks'

interface RequestContext {
  /** Führt `fn` mit der Kennung `id` aus; was darin entsteht, auch asynchron, trägt sie. */
  run<T>(id: string, fn: () => T): T
  /** Die Kennung des Vorgangs, in dem der Aufruf läuft; außerhalb `undefined`. */
  current(): string | undefined
}

export function createRequestContext(): RequestContext {
  const storage = new AsyncLocalStorage<string>()
  return {
    run: (id, fn) => storage.run(id, fn),
    current: () => storage.getStore()
  }
}

/** Die Namen der Methoden eines Teils, auch der optionalen. */
export type MethodOf<T> = {
  [K in keyof T]-?: NonNullable<T[K]> extends (...args: never[]) => unknown ? K : never
}[keyof T]

/**
 * Das Teil, dessen `methods` im Kontext laufen, in dem es entstand, nicht in dem
 * des Aufrufers. Im Zusammenbau entstanden heißt das: ohne Anfrage, und was sie
 * starten, trägt keine Kennung. Alles andere bleibt, wie es ist.
 */
export function outsideRequests<T extends object>(part: T, methods: readonly MethodOf<T>[]): T {
  const creation = new AsyncResource('minimap.outside-requests')
  const detached: T = { ...part }
  for (const name of methods) {
    const method: unknown = part[name]
    if (typeof method !== 'function') continue
    Object.assign(detached, {
      [name]: (...args: unknown[]): unknown =>
        creation.runInAsyncScope((): unknown => Reflect.apply(method, part, args))
    })
  }
  return detached
}
