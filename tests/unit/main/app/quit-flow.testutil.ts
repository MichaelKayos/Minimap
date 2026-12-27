/** Ein falsches `app` und ein Ablauf darauf, für die Tests von `quit-flow.ts`. */
import { EventEmitter } from 'node:events'
import { vi } from 'vitest'
import { quitFlow, type QuitStep } from '@src/main/app/quit-flow'

type QuitEvent = 'before-quit' | 'will-quit' | 'query-session-end' | 'session-end'

/**
 * Electrons `app`, soweit es ums Beenden geht: `requestQuit` ist ein Beenden
 * durch den Nutzer, etwa Cmd+Q. Wie bei Electron kommt zuerst `before-quit`;
 * hält es niemand an, `will-quit`; hält auch das niemand an, endet die App.
 * `quit()` löst beides erneut aus. Mit `aborted` bricht Electron das Beenden
 * nach `before-quit` ab, etwa weil ein Fenster nicht zugeht: `will-quit` bleibt aus.
 * `passes` löst ein Ereignis aus, etwa `query-session-end` von Windows.
 */
function fakeApp() {
  const events = new EventEmitter()
  const log: string[] = []
  let quitted = false
  let aborted = false
  const passes = (name: QuitEvent): boolean => {
    let held = false
    events.emit(name, { preventDefault: () => (held = true) })
    if (held) log.push(`${name} angehalten`)
    return !held
  }
  const requestQuit = (): void => {
    if (!passes('before-quit')) return
    if (aborted) return void log.push('abgebrochen')
    if (!passes('will-quit')) return
    log.push('beendet')
    quitted = true
  }
  const app = {
    on: (name: QuitEvent, listener: (event: { preventDefault(): void }) => void) => events.on(name, listener),
    quit: vi.fn(() => {
      log.push('app.quit')
      requestQuit()
    })
  }
  return { app, log, requestQuit, passes, quitted: () => quitted, abort: (value: boolean) => (aborted = value) }
}

/** Ein Versprechen, das der Test von außen erfüllt. */
export function pending<T>() {
  let resolve!: (value: T) => void
  const promise = new Promise<T>((done) => (resolve = done))
  return { promise, resolve }
}

/** Ein Schritt, der wartet, bis der Test ihn beendet. */
export function waitingStep(name: string, log: string[]) {
  const { promise, resolve } = pending<void>()
  const step: QuitStep = {
    name,
    run: () => {
      log.push(`${name} beginnt`)
      return promise.then(() => void log.push(`${name} fertig`))
    }
  }
  return { step, finish: () => resolve() }
}

/**
 * Ein Ablauf mit falschem `app`; ohne `ask` darf die App sofort enden. Ohne
 * `quiet` ist immer etwas offen, die Rückfrage kommt also.
 */
export function setup(
  steps: (log: string[]) => readonly QuitStep[],
  ask: () => Promise<boolean> = async () => true,
  quiet: () => boolean = () => false
) {
  const fake = fakeApp()
  const list = steps(fake.log)
  const options = {
    ask: vi.fn((_decided?: () => void) => ask()),
    cancelled: vi.fn(),
    sessionEnds: vi.fn(),
    quiet: vi.fn(quiet),
    steps: () => list,
    log: { error: vi.fn(), info: vi.fn() },
    stepLimitMs: 10_000,
    allowedLimitMs: 10_000
  }
  const flow = quitFlow(fake.app, options)
  return { ...fake, flow, options }
}
