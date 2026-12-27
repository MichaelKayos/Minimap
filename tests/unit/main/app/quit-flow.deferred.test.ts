import { EventEmitter } from 'node:events'
import { describe, expect, it, vi } from 'vitest'
import { quitFlow } from '@src/main/app/quit-flow'

describe('Der Ablauf beim Beenden: das letzte app.quit() (testarchitektur/82)', () => {
  it('beendet nach dem letzten wartenden Schritt erst in einer neuen Aufgabe, nicht in dessen Kette', async () => {
    // Unter Windows überging Electron ein app.quit() aus der Kette, die das Schließen des HTTP-Servers des
    // MCP-Endpunkts erfüllt: kein before-quit, kein will-quit, der Prozess blieb ohne Fenster stehen.
    const events = new EventEmitter()
    const passes = (name: string): boolean => {
      let held = false
      events.emit(name, { preventDefault: () => (held = true) })
      return !held
    }
    let ended = false
    const app = {
      on: (name: string, listener: (event: { preventDefault(): void }) => void) => events.on(name, listener),
      quit: vi.fn(() => {
        if (passes('before-quit') && passes('will-quit')) ended = true
      })
    }
    let finish!: () => void
    const stopped = new Promise<void>((done) => (finish = done))
    quitFlow(app, {
      ask: async () => true,
      quiet: () => false,
      steps: () => [{ name: 'mcp-endpoint.stop', run: () => stopped }],
      log: { error: vi.fn(), info: vi.fn() },
      stepLimitMs: 10_000,
      allowedLimitMs: 10_000
    })
    app.quit()
    await vi.waitFor(() => expect(app.quit).toHaveBeenCalledTimes(2))
    expect(ended).toBe(false)
    finish()
    for (let tick = 0; tick < 20; tick++) await Promise.resolve()
    expect(app.quit).toHaveBeenCalledTimes(2)
    await new Promise((done) => setTimeout(done, 0))
    expect(app.quit).toHaveBeenCalledTimes(3)
    expect(ended).toBe(true)
  })
})
