import { EventEmitter } from 'node:events'
import { describe, expect, it, vi } from 'vitest'
import { quitFlow, type QuitStep } from '@src/main/app/quit-flow'

type QuitEvent = 'before-quit' | 'will-quit' | 'query-session-end' | 'session-end'

/**
 * Electrons `app` wie in `browser.cc`: Während `will-quit` läuft, gilt das Beenden
 * schon als im Gang, und ein weiteres `quit()` wird überhört. Ob `will-quit`
 * angehalten wurde, liest Electron erst, wenn auch die Mikroaufgaben danach durch
 * sind, also nach Versprechen, die in dieser Runde erfüllt werden; hier mit
 * `setImmediate` nachgebildet. Angehalten endet das Beenden, und die App läuft weiter.
 */
function electronLikeApp() {
  const events = new EventEmitter()
  const log: string[] = []
  let quitting = false
  let ended = false
  const app = {
    on: (name: QuitEvent, listener: (event: { preventDefault(): void }) => void) => events.on(name, listener),
    quit: vi.fn(() => {
      if (quitting) return void log.push('app.quit überhört')
      log.push('app.quit')
      quitting = true
      let held = false
      events.emit('before-quit', { preventDefault: () => (held = true) })
      if (held) {
        quitting = false
        return void log.push('before-quit angehalten')
      }
      events.emit('will-quit', { preventDefault: () => (held = true) })
      setImmediate(() => {
        quitting = false
        if (held) return void log.push('will-quit angehalten')
        log.push('beendet')
        ended = true
      })
    })
  }
  return { app, log, ended: () => ended }
}

describe('Der Ablauf beim Beenden: Schritte, die in derselben Runde fertig sind', () => {
  it('beendet die App auch dann, wenn der wartende Schritt sofort erfüllt ist (MCP-Endpunkt ohne Verbindung)', async () => {
    const { app, log, ended } = electronLikeApp()
    const steps: QuitStep[] = [{ name: 'mcp-endpoint.stop', run: () => Promise.resolve() }]
    quitFlow(app, {
      ask: async () => true,
      quiet: () => true,
      steps: () => steps,
      log: { error: vi.fn(), info: vi.fn() },
      stepLimitMs: 10_000,
      allowedLimitMs: 10_000
    })
    app.quit()
    await vi.waitFor(() => expect(ended()).toBe(true))
    expect(log).toEqual(['app.quit', 'will-quit angehalten', 'app.quit', 'beendet'])
  })
})
