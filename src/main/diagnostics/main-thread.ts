/**
 * Der Wächter des Hauptthreads (remote-control/313): Bleibt der Hauptprozess länger als eine Sekunde blockiert, wartet
 * so lange jede Anfrage, auch die vom Handy. Dann steht im Protokoll eine Zeile `main-thread.blocked`:
 *
 * - `ms`: wie lange nichts anderes lief, bis zu `BEAT_MS` zu viel.
 * - `cpuMs`: Rechenzeit des Prozesses darin. Viel weniger als `ms` heißt: Er wartete, etwa auf die Platte.
 * - `during`: welche benannten Vorgänge liefen, zuerst der mit der längsten Arbeit am Stück. Nur Namen aus dem Code,
 *   nie Inhalte oder Pfade. Ist die Liste leer, war es Arbeit, die noch niemand benennt.
 *
 * Er misst mit einem Zeitgeber: Kommt der zu spät dran, war der Thread so lange belegt. Vorgänge benennen Router, Tor der
 * Agenten-API und Zusammenbau (`named`); die Fachmodule wissen nichts davon. Aus denselben Vorgängen entsteht die
 * Aufzeichnung (`recording`, remote-control/361), solange jemand eine gestartet hat.
 */
import { AsyncLocalStorage } from 'node:async_hooks'
import type { Disposable } from '../ports/disposable'
import type { Logger } from '../ports/logger'
import { v8Sampler, type Sampler } from './hot-spots'
import { rateLimit } from './rate-limit'
import { createRecording, type EndedWork } from './recording'
import type { MethodOf } from './request-context'

const BEAT_MS = 250
/** Ab dieser Lücke zwischen zwei Schlägen steht es im Protokoll. */
const BLOCKED_MS = 1_000
/** Eine so lange Lücke fast ohne Rechenzeit ist ein Rechner, der schlief. */
const ASLEEP_MS = 10_000
const ASLEEP_SHARE = 0.01
const MOST_NAMES = 5
const LINES_PER_MINUTE = 10

/** `atOnce`: bis zur Rückgabe am Stück, bei einem Promise also bis zu seinem ersten Warten. */
type Work = Omit<EndedWork, 'failed'>

const processClock = {
  now: () => performance.now(),
  cpuMs() {
    const { user, system } = process.cpuUsage()
    return (user + system) / 1_000
  },
  /** Rechenzeit nur des Hauptthreads. */
  threadMs() {
    const { user, system } = process.threadCpuUsage()
    return (user + system) / 1_000
  }
}

/** Endete ein Vorgang mit einem Grund statt einem Wert? Ergebnisse nennen ihn als `reason` oder `ok: false`. */
const refused = (result: unknown): boolean =>
  typeof result === 'object' && result !== null && ('reason' in result || ('ok' in result && result.ok === false))

export function createMainThreadWatch(log: Pick<Logger, 'warn'>, clock = processClock, sampler: Sampler = v8Sampler()) {
  const running = new Set<Work>()
  /** Was seit dem letzten Schlag endete. */
  let ended: Work[] = []
  const limit = rateLimit(LINES_PER_MINUTE, 60_000)
  const recording = createRecording(clock, () => running, sampler)
  /** Wie viele benannte Vorgänge gerade ineinander am Stück laufen. */
  let depth = 0
  /** Der Vorgang, aus dem ein Aufruf kommt, auch nach `await`. Ein beendeter zählt nicht: Seine Zeitgeber leben weiter. */
  const within = new AsyncLocalStorage<Work>()

  function during<T>(name: string, run: () => T): T {
    const began = clock.now()
    const outer = within.getStore()
    const caller = outer && running.has(outer) ? outer.name : undefined
    const work: Work = { name, began, atOnce: 0, nested: depth > 0, caller }
    const end = (failed: boolean) => {
      if (!running.delete(work)) return
      ended.push(work)
      recording.add({ ...work, failed })
    }
    running.add(work)
    const returned = () => {
      depth--
      work.atOnce = clock.now() - began
    }
    depth++
    let result: T
    try {
      result = within.run(work, run)
    } catch (error) {
      returned()
      end(true)
      throw error
    }
    returned()
    if (result instanceof Promise)
      result.then(
        (value) => end(refused(value)),
        () => end(true)
      )
    else end(refused(result))
    return result
  }

  /** Das Teil, dessen genannte Methoden als Vorgang mit diesem Namen laufen. Alles andere bleibt, wie es ist. */
  const named = <T extends object>(part: T, methods: Partial<Record<MethodOf<T>, string>>): T =>
    watchedPart(part, Object.entries<string | undefined>(methods))

  function watchedPart<T extends object>(part: T, methods: readonly (readonly [string, string | undefined])[]): T {
    const watched: T = { ...part }
    for (const [method, name] of methods) {
      const original: unknown = Reflect.get(part, method)
      if (typeof original !== 'function' || name === undefined) continue
      Object.assign(watched, {
        [method]: (...args: unknown[]): unknown => during(name, (): unknown => Reflect.apply(original, part, args))
      })
    }
    return watched
  }

  /** Die Namen der Vorgänge seit dem letzten Schlag, jeder einmal. */
  function names(): string[] {
    const works = [...ended, ...running].toSorted((a, b) => b.atOnce - a.atOnce)
    return [...new Set(works.map(({ name }) => name))].slice(0, MOST_NAMES)
  }

  function report(ms: number, cpuMs: number): void {
    if (ms >= ASLEEP_MS && cpuMs < ms * ASLEEP_SHARE) return
    recording.beat(ms - BEAT_MS, names)
    if (ms <= BLOCKED_MS) return
    const { allowed, droppedBefore } = limit.take(clock.now())
    if (!allowed) return
    log.warn('main-thread.blocked', {
      ms: Math.round(ms),
      cpuMs: Math.round(cpuMs),
      during: names(),
      ...(droppedBefore > 0 && { skipped: droppedBefore })
    })
  }

  return {
    /** Führt `run` als Vorgang `name` aus und gibt das Ergebnis unverändert weiter; ein Promise zählt bis zu seinem Ende. */
    during,
    /** Die Aufzeichnung für die Agenten-API. */
    recording: { start: recording.start, stop: recording.stop, read: recording.read },
    named,
    /** Das Teil, dessen Methoden alle als Vorgang `<bereich>.<methode>` laufen, etwa jeder Aufruf von Git. */
    namedAll<T extends object>(part: T, area: string): T {
      return watchedPart(
        part,
        Object.keys(part).map((method) => [method, `${area}.${method}`])
      )
    },
    start(): Disposable {
      let at = clock.now()
      let cpu = clock.cpuMs()
      const timer = setInterval(() => {
        const [now, used] = [clock.now(), clock.cpuMs()]
        report(now - at, used - cpu)
        at = now
        cpu = used
        ended = []
      }, BEAT_MS)
      timer.unref()
      return { dispose: () => clearInterval(timer) }
    }
  }
}

export type MainThreadWatch = ReturnType<typeof createMainThreadWatch>
