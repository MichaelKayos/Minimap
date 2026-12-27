// Der Start der App im E2E (testarchitektur/96): genau eine Wiederholung, nur bei einer Zeitüberschreitung, und erst, wenn der
// erste Prozess fort und das Testprofil frei ist.
import { EventEmitter } from 'node:events'
import { describe, expect, it } from 'vitest'
import { isStartTimeout, launchWithin, startWithRetry, withExtraTime } from '../../../scripts/lib/e2e-start.mjs'

const timeout = (message: string) => Object.assign(new Error(message), { name: 'TimeoutError' })
const first = timeout('electron.launch: Timeout 30000ms exceeded.\nCall log:\n  - <launching>')

/**
 * Ein Start, dessen Versuche nacheinander `attempts` ergeben (ein Fehler wird geworfen). `held`: was die Abfragen des
 * Profils nacheinander melden, die letzte Antwort bleibt. `log` hält die Reihenfolge der Schritte fest.
 */
function scenario(attempts: (Error | string)[], held: number[][] = [[]]) {
  const log: string[] = []
  const reports: string[] = []
  const answers = [...held]
  const result = startWithRetry({
    start: async () => {
      log.push('start')
      const outcome = attempts.shift()
      if (outcome === undefined) throw new Error('Ein Start zu viel.')
      if (outcome instanceof Error) throw outcome
      return outcome
    },
    end: async () => void log.push('end'),
    holders: async () => {
      const pids = (answers.length > 1 ? answers.shift() : answers[0]) ?? []
      log.push(`holders ${pids.length}`)
      return pids
    },
    kill: async (pids) => void log.push(`kill ${pids.join(',')}`),
    pause: async () => void log.push('pause'),
    report: (message) => void reports.push(message)
  })
  return { result, log, reports }
}

describe('startWithRetry', () => {
  it('startet ohne Fehler einmal und meldet nichts', async () => {
    const { result, log, reports } = scenario(['App'])
    await expect(result).resolves.toBe('App')
    expect(log).toEqual(['start'])
    expect(reports).toEqual([])
  })

  it('wiederholt nach einer Zeitüberschreitung einmal, beendet davor den ersten Prozess und meldet es', async () => {
    const { result, log, reports } = scenario([first, 'App'])
    await expect(result).resolves.toBe('App')
    expect(log).toEqual(['start', 'end', 'holders 0', 'start'])
    expect(reports).toEqual([
      'App-Start lief in die Frist und wird einmal wiederholt: electron.launch: Timeout 30000ms exceeded.'
    ])
  })

  it('wirft nach zwei Zeitüberschreitungen den ursprünglichen Fehler, ohne dritten Versuch', async () => {
    const { result, log, reports } = scenario([first, timeout('zweite'), 'App'])
    await expect(result).rejects.toBe(first)
    expect(log.filter((step) => step === 'start')).toHaveLength(2)
    expect(reports).toHaveLength(1)
  })

  it('wirft den Fehler des zweiten Versuchs, wenn er anders scheitert', async () => {
    const other = new Error('Process failed to launch!')
    await expect(scenario([first, other]).result).rejects.toBe(other)
  })

  it('wiederholt keinen anderen Fehler', async () => {
    const other = new Error('Process failed to launch!')
    const { result, log, reports } = scenario([other, 'App'])
    await expect(result).rejects.toBe(other)
    expect(log).toEqual(['start'])
    expect(reports).toEqual([])
  })

  it('beendet einen Prozess, der das Profil noch hält, und startet erst, wenn er fort ist', async () => {
    const { result, log } = scenario([first, 'App'], [[4711], [4711], []])
    await expect(result).resolves.toBe('App')
    expect(log).toEqual(['start', 'end', 'holders 1', 'kill 4711', 'holders 1', 'pause', 'holders 0', 'start'])
  })

  it('startet nicht neu, solange der erste Prozess das Profil hält, und meldet beides', async () => {
    const { result, log, reports } = scenario([first, 'App'], [[4711]])
    await expect(result).rejects.toBe(first)
    expect(log.filter((step) => step === 'start')).toHaveLength(1)
    expect(reports).toHaveLength(2)
    expect(reports[1]).toContain('Kein zweiter App-Start')
  })
})

describe('isStartTimeout', () => {
  it('erkennt nur die Zeitüberschreitung von Playwright, nicht das Wort in einer Meldung', () => {
    expect(isStartTimeout(first)).toBe(true)
    expect(isStartTimeout(new Error('Timeout 30000ms exceeded'))).toBe(false)
    expect(isStartTimeout('TimeoutError')).toBe(false)
  })
})

describe('withExtraTime', () => {
  /** Ein Fall mit 45 s Frist, dessen Uhr `time.now` ist; `limits` hält jede gesetzte Frist fest. */
  function runningCase() {
    const limits = [45_000]
    const time = { now: 44_000 }
    const step = (duration: number, intervened: boolean) =>
      withExtraTime(
        { limit: limits.at(-1)!, set: (ms) => void limits.push(ms), now: () => time.now },
        300_000,
        async (keep) => {
          if (intervened) keep()
          time.now += duration
        }
      )
    return { limits, step }
  }

  it('gibt die Zeit vor dem Schritt und nimmt sie danach zurück, auch über mehrere Neustarts', async () => {
    const { limits, step } = runningCase()
    await step(3_000, false)
    await step(3_000, false)
    expect(limits).toEqual([45_000, 345_000, 45_000, 345_000, 45_000])
  })

  it('lässt dem Fall nach einem Eingriff nur die Zeit, die der Schritt brauchte', async () => {
    const { limits, step } = runningCase()
    await step(40_000, true)
    expect(limits.at(-1)).toBe(85_000)
  })

  it('nimmt die Zeit auch nach einem Fehler zurück', async () => {
    const limits: number[] = []
    const failing = withExtraTime({ limit: 45_000, set: (ms) => void limits.push(ms) }, 1_000, () =>
      Promise.reject(first)
    )
    await expect(failing).rejects.toBe(first)
    expect(limits).toEqual([46_000, 45_000])
  })
})

describe('launchWithin', () => {
  /** Ein Prozess, dessen Worker unbehandelte Ablehnungen in `seen` sammelt. */
  function worker() {
    const target = new EventEmitter()
    const seen: unknown[] = []
    const listener = (reason: unknown) => void seen.push(reason)
    target.on('unhandledRejection', listener)
    return { target, seen, listener }
  }

  it('hält die übrigen Ablehnungen derselben Zeitüberschreitung vom Worker fern, der Start scheitert weiter', async () => {
    const { target, seen, listener } = worker()
    const launch = async () => {
      target.emit('unhandledRejection', timeout('Timeout 30000ms exceeded.'), undefined)
      throw first
    }
    await expect(launchWithin(launch, 30_000, target)).rejects.toBe(first)
    expect(seen).toEqual([])
    expect(target.listeners('unhandledRejection')).toEqual([listener])
  })

  it('reicht jede andere Ablehnung weiter, auch eine Zeitüberschreitung mit anderer Frist', async () => {
    const { target, seen } = worker()
    const others = [new Error('anderer Fehler'), timeout('Timeout 500ms exceeded.')]
    const launch = async () => {
      for (const other of others) target.emit('unhandledRejection', other, undefined)
      return 'App'
    }
    await expect(launchWithin(launch, 30_000, target)).resolves.toBe('App')
    expect(seen).toEqual(others)
  })
})
