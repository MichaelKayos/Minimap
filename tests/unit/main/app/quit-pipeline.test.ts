import { EventEmitter } from 'node:events'
import { describe, expect, it, vi } from 'vitest'
import { fakePtyPort } from '../../../fakes/pty'
import { terminalDrain } from '../../../../src/main/app/quit-drain'
import { quitPipeline, type QuitStep } from '../../../../src/main/app/quit-pipeline'

/**
 * Electrons `app`, soweit es ums Beenden geht: `requestQuit` ist ein Beenden
 * durch den Nutzer oder die App; ein nicht angehaltenes `will-quit` beendet sie.
 * `quit()` löst wie bei Electron erneut `will-quit` aus.
 */
function fakeApp() {
  const events = new EventEmitter()
  const log: string[] = []
  let quitted = false
  const requestQuit = (): void => {
    log.push('will-quit')
    let held = false
    events.emit('will-quit', { preventDefault: () => (held = true) })
    if (held) log.push('angehalten')
    else {
      log.push('beendet')
      quitted = true
    }
  }
  const app = {
    on: (name: 'will-quit', listener: (event: { preventDefault(): void }) => void) => events.on(name, listener),
    quit: vi.fn(() => {
      log.push('app.quit')
      requestQuit()
    })
  }
  return { app, log, requestQuit, quitted: () => quitted }
}

/** Ein Schritt, der wartet, bis der Test ihn beendet. */
function waitingStep(name: string, log: string[]) {
  let finish!: () => void
  const step: QuitStep = {
    name,
    run: () => {
      log.push(`${name} beginnt`)
      return new Promise<void>((resolve) => (finish = resolve)).then(() => void log.push(`${name} fertig`))
    }
  }
  return { step, finish: () => finish() }
}

const options = () => ({ log: { error: vi.fn() }, stepLimitMs: 10_000 })

describe('Eine Quit-Pipeline', () => {
  it('ohne wartenden Schritt hält sie nichts an: Die App endet beim ersten will-quit', () => {
    const { app, log, requestQuit, quitted } = fakeApp()
    quitPipeline(app, [
      { name: 'eins', run: () => void log.push('eins') },
      { name: 'zwei', run: () => void log.push('zwei') }
    ], options())
    requestQuit()
    expect(log).toEqual(['will-quit', 'eins', 'zwei', 'beendet'])
    expect(app.quit).not.toHaveBeenCalled()
    expect(quitted()).toBe(true)
  })

  it('mit zwei wartenden Schritten: Reihenfolge eingehalten, quit genau einmal, auch bei einem zweiten Beenden dazwischen', async () => {
    const { app, log, requestQuit, quitted } = fakeApp()
    const first = waitingStep('Diagnose', log)
    const second = waitingStep('Terminals', log)
    quitPipeline(app, [
      { name: 'trennen', run: () => void log.push('trennen') },
      first.step,
      second.step,
      { name: 'PTY schließen', run: () => void log.push('PTY schließen') }
    ], options())

    requestQuit()
    expect(log).toEqual(['will-quit', 'trennen', 'Diagnose beginnt', 'angehalten'])
    // Ein zweites Beenden, etwa noch einmal Cmd+Q: weiter angehalten, kein Schritt doppelt.
    requestQuit()
    first.finish()
    await vi.waitFor(() => expect(log).toContain('Terminals beginnt'))
    requestQuit()
    second.finish()
    await vi.waitFor(() => expect(quitted()).toBe(true))

    expect(log).toEqual([
      'will-quit', 'trennen', 'Diagnose beginnt', 'angehalten',
      'will-quit', 'angehalten',
      'Diagnose fertig', 'Terminals beginnt',
      'will-quit', 'angehalten',
      'Terminals fertig', 'PTY schließen',
      'app.quit', 'will-quit', 'beendet'
    ])
    expect(app.quit).toHaveBeenCalledOnce()
  })

  it('ein Schritt, der wirft, hält das Beenden nicht auf; der Fehler steht im Protokoll', async () => {
    const { app, log, requestQuit, quitted } = fakeApp()
    const settings = options()
    quitPipeline(app, [
      { name: 'wirft sofort', run: () => { throw new Error('kaputt') } },
      { name: 'lehnt ab', run: () => Promise.reject(new Error('später kaputt')) },
      { name: 'danach', run: () => void log.push('danach') }
    ], settings)
    requestQuit()
    await vi.waitFor(() => expect(quitted()).toBe(true))
    expect(log).toContain('danach')
    expect(settings.log.error).toHaveBeenCalledWith('wirft sofort', new Error('kaputt'))
    expect(settings.log.error).toHaveBeenCalledWith('lehnt ab', new Error('später kaputt'))
    expect(app.quit).toHaveBeenCalledOnce()
  })

  it('ein Schritt, der die Zeitgrenze reißt, hält das Beenden nicht auf', async () => {
    vi.useFakeTimers()
    try {
      const { app, log, requestQuit, quitted } = fakeApp()
      const settings = options()
      quitPipeline(app, [
        { name: 'hängt', run: () => new Promise<void>(() => {}) },
        { name: 'danach', run: () => void log.push('danach') }
      ], settings)
      requestQuit()
      await vi.advanceTimersByTimeAsync(9_999)
      expect(quitted()).toBe(false)
      await vi.advanceTimersByTimeAsync(1)
      expect(quitted()).toBe(true)
      expect(log).toContain('danach')
      expect(settings.log.error).toHaveBeenCalledWith('hängt', expect.stringContaining('10000 ms'))
      expect(app.quit).toHaveBeenCalledOnce()
    } finally {
      vi.useRealTimers()
    }
  })
})

describe('Die Schritte der App: Terminals, Aufzeichnung, PTY-Port', () => {
  /** Wie in `compose.ts`, mit falschem Port und falscher Aufzeichnung. */
  function appSteps(options: { waitsForExitsOnQuit: boolean; exits: Promise<void>[]; recording?: Promise<void> }) {
    const fake = fakeApp()
    const pty = fakePtyPort({ waitsForExitsOnQuit: options.waitsForExitsOnQuit })
    const terminals = terminalDrain({
      pty: pty.port,
      detachAll: () => void fake.log.push('trennen'),
      pendingExits: () => options.exits,
      waitMs: 5_000
    })
    quitPipeline(fake.app, [
      { name: 'trennen', run: terminals.detach },
      { name: 'diagnostics.stop', run: () => options.recording },
      { name: 'abwarten', run: terminals.settled },
      { name: 'PTY schließen', run: () => pty.port.shutdown() }
    ], { log: { error: vi.fn() }, stepLimitMs: 10_000 })
    return { ...fake, shutdowns: () => pty.calls.shutdown }
  }

  it('macOS und Linux ohne Aufzeichnung: trennen, Port schließen, sofort beendet', () => {
    const { log, requestQuit, quitted, shutdowns, app } = appSteps({ waitsForExitsOnQuit: false, exits: [new Promise(() => {})] })
    requestQuit()
    expect(log).toEqual(['will-quit', 'trennen', 'beendet'])
    expect(quitted()).toBe(true)
    expect(shutdowns()).toBe(1)
    expect(app.quit).not.toHaveBeenCalled()
  })

  it('Windows mit laufenden Terminals und Aufzeichnung: der Port schließt genau einmal, nach den Terminals', async () => {
    let exit!: () => void
    let saved!: () => void
    const { log, requestQuit, quitted, shutdowns, app } = appSteps({
      waitsForExitsOnQuit: true,
      exits: [new Promise<void>((resolve) => (exit = resolve))],
      recording: new Promise<void>((resolve) => (saved = resolve))
    })
    requestQuit()
    requestQuit()
    saved()
    await Promise.resolve()
    expect(shutdowns()).toBe(0)
    exit()
    await vi.waitFor(() => expect(quitted()).toBe(true))
    expect(log).toEqual(['will-quit', 'trennen', 'angehalten', 'will-quit', 'angehalten', 'app.quit', 'will-quit', 'beendet'])
    expect(shutdowns()).toBe(1)
    expect(app.quit).toHaveBeenCalledOnce()
  })
})
