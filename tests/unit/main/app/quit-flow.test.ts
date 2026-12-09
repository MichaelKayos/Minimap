import { EventEmitter } from 'node:events'
import { describe, expect, it, vi } from 'vitest'
import { fakePtyPort } from '../../../fakes/pty'
import { createLifecycle } from '../../../../src/main/app/lifecycle'
import { ownTerminalDrain, terminalDrain } from '../../../../src/main/app/quit-drain'
import { quitFlow, type QuitStep } from '../../../../src/main/app/quit-flow'

type QuitEvent = 'before-quit' | 'will-quit'

/**
 * Electrons `app`, soweit es ums Beenden geht: `requestQuit` ist ein Beenden
 * durch den Nutzer, etwa Cmd+Q. Wie bei Electron kommt zuerst `before-quit`;
 * hält es niemand an, `will-quit`; hält auch das niemand an, endet die App.
 * `quit()` löst beides erneut aus.
 */
function fakeApp() {
  const events = new EventEmitter()
  const log: string[] = []
  let quitted = false
  const passes = (name: QuitEvent): boolean => {
    let held = false
    events.emit(name, { preventDefault: () => (held = true) })
    if (held) log.push(`${name} angehalten`)
    return !held
  }
  const requestQuit = (): void => {
    if (!passes('before-quit') || !passes('will-quit')) return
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
  return { app, log, requestQuit, quitted: () => quitted }
}

/** Ein Versprechen, das der Test von außen erfüllt. */
function pending<T>() {
  let resolve!: (value: T) => void
  const promise = new Promise<T>((done) => (resolve = done))
  return { promise, resolve }
}

/** Ein Schritt, der wartet, bis der Test ihn beendet. */
function waitingStep(name: string, log: string[]) {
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

/** Ein Ablauf mit falschem `app`; ohne `ask` darf die App sofort enden. */
function setup(steps: (log: string[]) => readonly QuitStep[], ask: () => Promise<boolean> = async () => true) {
  const fake = fakeApp()
  const list = steps(fake.log)
  const options = { ask: vi.fn(ask), steps: () => list, log: { error: vi.fn() }, stepLimitMs: 10_000 }
  const flow = quitFlow(fake.app, options)
  return { ...fake, flow, options }
}

describe('Der Ablauf beim Beenden: die Rückfrage', () => {
  it('fragt zuerst und beendet erst danach, mit genau einem app.quit()', async () => {
    const { app, log, requestQuit, quitted, options } = setup((log) => [
      { name: 'eins', run: () => void log.push('eins') },
      { name: 'zwei', run: () => void log.push('zwei') }
    ])
    requestQuit()
    expect(log).toEqual(['before-quit angehalten'])
    await vi.waitFor(() => expect(quitted()).toBe(true))
    // Ohne wartenden Schritt hält will-quit nichts an.
    expect(log).toEqual(['before-quit angehalten', 'app.quit', 'eins', 'zwei', 'beendet'])
    expect(options.ask).toHaveBeenCalledOnce()
    expect(app.quit).toHaveBeenCalledOnce()
  })

  it('ein zweites Beenden während der Frage geht nicht verloren: Nach „Abbrechen“ fragt sie noch einmal', async () => {
    const answers = [pending<boolean>(), pending<boolean>()]
    let asked = 0
    const { app, requestQuit, quitted, flow, options } = setup(
      () => [],
      () => answers[asked++]!.promise
    )
    requestQuit()
    expect(flow.isQuitting()).toBe(false)
    requestQuit()
    expect(options.ask).toHaveBeenCalledOnce()

    answers[0]!.resolve(false)
    await vi.waitFor(() => expect(options.ask).toHaveBeenCalledTimes(2))
    expect(app.quit).not.toHaveBeenCalled()
    answers[1]!.resolve(true)
    await vi.waitFor(() => expect(quitted()).toBe(true))
    expect(app.quit).toHaveBeenCalledOnce()
  })

  it('ein zweites Beenden während der Frage fragt nach „weiterlaufen“ nicht noch einmal', async () => {
    const answer = pending<boolean>()
    const { app, requestQuit, quitted, options } = setup(
      () => [],
      () => answer.promise
    )
    requestQuit()
    requestQuit()
    answer.resolve(true)
    await vi.waitFor(() => expect(quitted()).toBe(true))
    expect(options.ask).toHaveBeenCalledOnce()
    expect(app.quit).toHaveBeenCalledOnce()
  })

  it('nach einem Abbruch bleibt die App offen, die Fenster fragen weiter, und das nächste Beenden fragt wieder', async () => {
    const { app, log, requestQuit, quitted, flow, options } = setup(
      (log) => [{ name: 'Schritt', run: () => void log.push('Schritt') }],
      async () => false
    )
    requestQuit()
    await vi.waitFor(() => expect(options.ask).toHaveBeenCalledOnce())
    await Promise.resolve()
    expect(flow.isQuitting()).toBe(false)
    expect(log).toEqual(['before-quit angehalten'])

    options.ask.mockImplementation(async () => true)
    requestQuit()
    await vi.waitFor(() => expect(quitted()).toBe(true))
    expect(options.ask).toHaveBeenCalledTimes(2)
    expect(log).toEqual(['before-quit angehalten', 'before-quit angehalten', 'app.quit', 'Schritt', 'beendet'])
    expect(app.quit).toHaveBeenCalledOnce()
  })

  it('eine Frage, die wirft, steht im Protokoll und lässt die App offen', async () => {
    const { app, requestQuit, flow, options } = setup(
      () => [],
      () => Promise.reject(new Error('kaputt'))
    )
    requestQuit()
    await vi.waitFor(() => expect(options.log.error).toHaveBeenCalledWith('App beenden', new Error('kaputt')))
    expect(app.quit).not.toHaveBeenCalled()
    expect(flow.isQuitting()).toBe(false)
  })

  it('request geht wie jedes Beenden durch die Frage, etwa nach dem letzten Fenster', async () => {
    const answer = pending<boolean>()
    const { app, log, requestQuit, quitted, flow, options } = setup(
      () => [],
      () => answer.promise
    )
    flow.request()
    expect(app.quit).toHaveBeenCalledOnce()
    expect(options.ask).toHaveBeenCalledOnce()
    expect(quitted()).toBe(false)
    answer.resolve(true)
    await vi.waitFor(() => expect(quitted()).toBe(true))
    expect(flow.isQuitting()).toBe(true)
    // Nach dem Ende hält nichts mehr an.
    requestQuit()
    expect(log.slice(-2)).toEqual(['beendet', 'beendet'])
    expect(app.quit).toHaveBeenCalledTimes(2)
  })
})

describe('Der Ablauf beim Beenden: die Schritte nach der Frage', () => {
  it('mit zwei wartenden Schritten: Reihenfolge eingehalten, quit genau einmal, auch bei einem zweiten Beenden während des Abbaus', async () => {
    let first!: ReturnType<typeof waitingStep>
    let second!: ReturnType<typeof waitingStep>
    const { app, log, requestQuit, quitted, flow, options } = setup((log) => {
      first = waitingStep('Diagnose', log)
      second = waitingStep('Terminals', log)
      return [
        { name: 'trennen', run: () => void log.push('trennen') },
        first.step,
        second.step,
        { name: 'PTY schließen', run: () => void log.push('PTY schließen') }
      ]
    })

    requestQuit()
    await vi.waitFor(() => expect(log).toContain('Diagnose beginnt'))
    expect(flow.isQuitting()).toBe(true)
    // Ein zweites Beenden, etwa noch einmal Cmd+Q: keine zweite Frage, weiter angehalten, kein Schritt doppelt.
    requestQuit()
    first.finish()
    await vi.waitFor(() => expect(log).toContain('Terminals beginnt'))
    requestQuit()
    second.finish()
    await vi.waitFor(() => expect(quitted()).toBe(true))

    expect(log).toEqual([
      'before-quit angehalten',
      'app.quit',
      'trennen',
      'Diagnose beginnt',
      'will-quit angehalten',
      'will-quit angehalten',
      'Diagnose fertig',
      'Terminals beginnt',
      'will-quit angehalten',
      'Terminals fertig',
      'PTY schließen',
      'app.quit',
      'beendet'
    ])
    expect(options.ask).toHaveBeenCalledOnce()
    expect(app.quit).toHaveBeenCalledTimes(2)
  })

  it('ein Schritt, der wirft, hält das Beenden nicht auf; der Fehler steht im Protokoll', async () => {
    const { log, requestQuit, quitted, options } = setup((log) => [
      {
        name: 'wirft sofort',
        run: () => {
          throw new Error('kaputt')
        }
      },
      { name: 'lehnt ab', run: () => Promise.reject(new Error('später kaputt')) },
      { name: 'danach', run: () => void log.push('danach') }
    ])
    requestQuit()
    await vi.waitFor(() => expect(quitted()).toBe(true))
    expect(log).toContain('danach')
    expect(options.log.error).toHaveBeenCalledWith('wirft sofort', new Error('kaputt'))
    expect(options.log.error).toHaveBeenCalledWith('lehnt ab', new Error('später kaputt'))
  })

  it('ein hängender Schritt läuft in seine Grenze, danach geht es weiter', async () => {
    vi.useFakeTimers()
    try {
      const { log, requestQuit, quitted, options } = setup((log) => [
        { name: 'hängt', run: () => new Promise<void>(() => {}) },
        { name: 'danach', run: () => void log.push('danach') }
      ])
      requestQuit()
      await vi.advanceTimersByTimeAsync(0)
      expect(log).toEqual(['before-quit angehalten', 'app.quit', 'will-quit angehalten'])
      await vi.advanceTimersByTimeAsync(9_999)
      expect(quitted()).toBe(false)
      await vi.advanceTimersByTimeAsync(1)
      expect(quitted()).toBe(true)
      expect(log).toContain('danach')
      expect(options.log.error).toHaveBeenCalledWith('hängt', expect.stringContaining('10000 ms'))
    } finally {
      vi.useRealTimers()
    }
  })
})

describe('Die Schritte aus der Liste (lifecycle.ts): Terminals, Aufzeichnung, PTY-Port', () => {
  /** Die Liste wie in `compose.ts`: der Port vor den Terminals, mit falschem Port und falscher Aufzeichnung. */
  function appSteps(options: { waitsForExitsOnQuit: boolean; exits: Promise<void>[]; recording?: Promise<void> }) {
    const pty = fakePtyPort({ waitsForExitsOnQuit: options.waitsForExitsOnQuit })
    const fake = setup((log) => {
      const lifecycle = createLifecycle({ error: vi.fn() })
      lifecycle.own({ dispose: () => pty.port.shutdown() })
      const terminals = terminalDrain({
        pty: pty.port,
        detachAll: () => void log.push('trennen'),
        pendingExits: () => options.exits,
        waitMs: 5_000
      })
      ownTerminalDrain(lifecycle.own, terminals, [{ name: 'diagnostics.stop', shutdown: () => options.recording }])
      return lifecycle.quitSteps()
    })
    return { ...fake, shutdowns: () => pty.calls.shutdown }
  }

  it('macOS und Linux ohne Aufzeichnung: trennen, Port schließen, sofort beendet', async () => {
    const { log, requestQuit, quitted, shutdowns, app } = appSteps({
      waitsForExitsOnQuit: false,
      exits: [new Promise(() => {})]
    })
    requestQuit()
    await vi.waitFor(() => expect(quitted()).toBe(true))
    expect(log).toEqual(['before-quit angehalten', 'app.quit', 'trennen', 'beendet'])
    expect(shutdowns()).toBe(1)
    expect(app.quit).toHaveBeenCalledOnce()
  })

  it('Windows mit laufenden Terminals und Aufzeichnung: der Port schließt genau einmal, nach den Terminals', async () => {
    const exit = pending<void>()
    const saved = pending<void>()
    const { log, requestQuit, quitted, shutdowns, app } = appSteps({
      waitsForExitsOnQuit: true,
      exits: [exit.promise],
      recording: saved.promise
    })
    requestQuit()
    await vi.waitFor(() => expect(log).toContain('trennen'))
    requestQuit()
    saved.resolve()
    await Promise.resolve()
    expect(shutdowns()).toBe(0)
    exit.resolve()
    await vi.waitFor(() => expect(quitted()).toBe(true))
    expect(log).toEqual([
      'before-quit angehalten',
      'app.quit',
      'trennen',
      'will-quit angehalten',
      'will-quit angehalten',
      'app.quit',
      'beendet'
    ])
    expect(shutdowns()).toBe(1)
    expect(app.quit).toHaveBeenCalledTimes(2)
  })
})
