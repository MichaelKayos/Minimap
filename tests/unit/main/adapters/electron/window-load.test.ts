import { describe, expect, it, vi } from 'vitest'
import { loadPage } from '@src/main/adapters/electron/window-load'

/** Ein Fenster, dessen `close` der Test auslöst. */
function windowWith(loadURL: () => Promise<void>, destroyed = false) {
  let close = () => {}
  const page = {
    loadURL: vi.fn(loadURL),
    isDestroyed: () => destroyed,
    on: (_event: 'close', listener: () => void) => {
      close = listener
    }
  }
  return { page, close: () => close() }
}

/** Ein Fenster, dessen Laden der Test scheitern lässt; `destroyed` wie nach dem Schließen des Fensters. */
function failingPage(destroyed: boolean) {
  const error = new Error("ERR_FAILED (-2) loading 'app://minimap/index.html'")
  return { error, ...windowWith(() => Promise.reject(error), destroyed) }
}

describe('Laden der Seite eines Fensters', () => {
  it('lädt die Adresse in die Seite', async () => {
    const log = { error: vi.fn() }
    const { page } = windowWith(() => Promise.resolve())
    loadPage(page, 'app://minimap/index.html', log)
    await vi.waitFor(() => expect(page.loadURL).toHaveBeenCalledWith('app://minimap/index.html'))
    expect(log.error).not.toHaveBeenCalled()
  })

  it('ein Scheitern bei offener Seite steht im Protokoll', async () => {
    const log = { error: vi.fn() }
    const { page, error } = failingPage(false)
    loadPage(page, 'app://minimap/index.html', log)
    await vi.waitFor(() => expect(log.error).toHaveBeenCalledWith('Fenster laden', error))
  })

  it('geht das Fenster zu, während die Seite noch lädt, ist das kein Fehler (App endet gleich nach dem Start)', async () => {
    const log = { error: vi.fn() }
    const { page } = failingPage(true)
    loadPage(page, 'app://minimap/index.html', log)
    await vi.waitFor(() => expect(page.loadURL).toHaveBeenCalled())
    await new Promise((done) => setImmediate(done))
    expect(log.error).not.toHaveBeenCalled()
  })

  it('scheitert das Laden, nachdem das Fenster zu gehen begann, aber bevor es zerstört ist, ist das kein Fehler', async () => {
    const log = { error: vi.fn() }
    let fail = (_error: Error) => {}
    const { page, close } = windowWith(() => new Promise((_done, reject) => (fail = reject)))
    loadPage(page, 'app://minimap/index.html', log)
    close()
    fail(new Error("ERR_FAILED (-2) loading 'app://minimap/index.html'"))
    await new Promise((done) => setImmediate(done))
    expect(log.error).not.toHaveBeenCalled()
  })
})
