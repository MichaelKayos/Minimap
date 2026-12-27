import * as v from 'valibot'
import { describe, expect, it, vi } from 'vitest'
import { event, message, none, request, nothing } from '@src/shared/contract/define'
import { environments } from '@src/shared/contract/environments'
import { sessions } from '@src/shared/contract/sessions'
import { terminal } from '@src/shared/contract/terminal'
import { MAX_NAME, MAX_TERMINAL_TEXT } from '@src/shared/contract/values'
import { Failed, remoteFailure } from '@src/shared/failure'
import { useLanguage } from '@src/shared/i18n/current'
import type { IpcEventLike, RouterIpc } from '@src/main/ports/app-shell'
import { createRouter } from '@src/main/ipc/router'
import { fakePage } from '@tests/fakes/connection'

/** Wie ipcMain: merkt sich je Kanal einen Handler und einen Empfänger. */
function fakeIpc() {
  const handlers = new Map<string, (event: IpcEventLike, ...args: unknown[]) => unknown>()
  const listeners = new Map<string, (event: IpcEventLike, ...args: unknown[]) => void>()
  const ipc: RouterIpc<IpcEventLike> = {
    handle: (channel, handler) => void handlers.set(channel, handler),
    removeHandler: (channel) => void handlers.delete(channel),
    on: (channel, listener) => void listeners.set(channel, listener),
    removeListener: (channel) => void listeners.delete(channel)
  }
  return { ipc, handlers, listeners }
}

const fromApp: IpcEventLike = { sender: fakePage(1) }
const fromElsewhere: IpcEventLike = { sender: fakePage(2) }
const isAppFrame = (event: IpcEventLike) => event === fromApp

const open = request('test.open', { in: v.string(), out: v.string() })
const recent = request('test.recent', { in: none, out: v.array(v.number()) })
const write = message('test.write', { in: v.object({ id: v.string(), data: v.string() }) })

describe('Router für Anfragen', () => {
  it('ruft den Handler mit geprüfter Eingabe und gibt sein Ergebnis zurück', async () => {
    const { ipc, handlers } = fakeIpc()
    const router = createRouter(ipc, isAppFrame, vi.fn())
    const handler = vi.fn(async (path: string) => `offen: ${path}`)

    router.handle(open, handler)

    await expect(handlers.get('test.open')?.(fromApp, '/projekt')).resolves.toBe('offen: /projekt')
    expect(handler).toHaveBeenCalledWith('/projekt', fromApp.sender)
  })

  it('nimmt eine Anfrage ohne Eingabe an', async () => {
    const { ipc, handlers } = fakeIpc()
    createRouter(ipc, isAppFrame, vi.fn()).handle(recent, () => [1, 2])

    await expect(handlers.get('test.recent')?.(fromApp)).resolves.toEqual([1, 2])
  })

  it('wirft in Vitest bei einem Ergebnis, das nicht zum Vertrag passt, ohne Markierung und ohne Protokoll (testing/29)', async () => {
    const { ipc, handlers } = fakeIpc()
    const log = vi.fn()
    createRouter(ipc, isAppFrame, log).handle(recent, () => ['eins'] as unknown as number[])

    const thrown: unknown = await Promise.resolve(handlers.get('test.recent')?.(fromApp)).catch((error) => error)
    expect(String(thrown)).toContain('Ergebnis test.recent passt nicht zum Vertrag: 0: erwartet number')
    // Kein Fehler des Handlers: Er reist nicht als `unexpected` zur Oberfläche.
    expect(remoteFailure(thrown)).toBeUndefined()
    expect(log).not.toHaveBeenCalled()
  })

  it('lehnt eine falsch geformte Eingabe ab, ohne den Handler zu rufen', async () => {
    const { ipc, handlers } = fakeIpc()
    const log = vi.fn()
    const handler = vi.fn()
    createRouter(ipc, isAppFrame, log).handle(open, handler)

    await expect(handlers.get('test.open')?.(fromApp, { path: '/projekt' })).rejects.toThrow(
      'Ungültige Eingabe für test.open'
    )
    expect(handler).not.toHaveBeenCalled()
    expect(log).toHaveBeenCalledWith('Anfrage test.open', expect.any(Error))
  })

  it('lehnt zu lange Eingaben aus dem Vertrag ab (A13)', async () => {
    const { ipc, handlers, listeners } = fakeIpc()
    const log = vi.fn()
    const router = createRouter(ipc, isAppFrame, log)
    const write = vi.fn()
    const rename = vi.fn()
    router.on(terminal.write, write)
    router.handle(sessions.rename, rename)

    listeners.get(terminal.write.channel)?.(fromApp, { sessionId: 'a', data: 'x'.repeat(MAX_TERMINAL_TEXT + 1) })
    await expect(
      handlers.get(sessions.rename.channel)?.(fromApp, { sessionId: 'a', name: 'x'.repeat(MAX_NAME + 1) })
    ).rejects.toThrow('Ungültige Eingabe für sessions.rename')
    expect(write).not.toHaveBeenCalled()
    expect(rename).not.toHaveBeenCalled()
    expect(log).toHaveBeenCalledTimes(2)
  })

  it('lehnt zusätzliche Argumente ab', async () => {
    const { ipc, handlers } = fakeIpc()
    const handler = vi.fn()
    createRouter(ipc, isAppFrame, vi.fn()).handle(open, handler)

    await expect(handlers.get('test.open')?.(fromApp, '/a', '/b')).rejects.toThrow('Ungültige Eingabe')
    expect(handler).not.toHaveBeenCalled()
  })

  it('lehnt eine Anfrage ab, die nicht aus einem Fenster der App kommt', async () => {
    const { ipc, handlers } = fakeIpc()
    const handler = vi.fn()
    createRouter(ipc, isAppFrame, vi.fn()).handle(open, handler)

    await expect(handlers.get('test.open')?.(fromElsewhere, '/projekt')).rejects.toThrow('Unbekannter Absender')
    expect(handler).not.toHaveBeenCalled()
  })

  it('schickt eine Ablehnung mit Markierung, damit die Oberfläche sie lesen kann', async () => {
    const { ipc, handlers } = fakeIpc()
    const log = vi.fn()
    createRouter(ipc, isAppFrame, log).handle(open, vi.fn())

    const rejectedInput: unknown = await Promise.resolve(handlers.get('test.open')?.(fromApp, 42)).catch(
      (error) => error
    )
    const rejectedSender: unknown = await Promise.resolve(handlers.get('test.open')?.(fromElsewhere, '/projekt')).catch(
      (error) => error
    )

    expect(remoteFailure(rejectedInput)).toEqual({
      kind: 'unexpected',
      message: expect.stringMatching(/^Ungültige Eingabe für test\.open/)
    })
    expect(remoteFailure(rejectedSender)).toEqual({
      kind: 'unexpected',
      message: expect.stringMatching(/^Unbekannter Absender/)
    })
    // Das Protokoll bekommt den Fehler wie bisher, ohne Markierung.
    expect(log).toHaveBeenCalledWith(
      'Anfrage test.open',
      expect.objectContaining({
        message: expect.stringMatching(/^Ungültige Eingabe für test\.open/)
      })
    )
  })

  it('markiert jeden Fehler eines Handlers: mit Art als diese, sonst als unexpected', async () => {
    const { ipc, handlers } = fakeIpc()
    const router = createRouter(ipc, isAppFrame, vi.fn())
    router.handle(open, () => {
      throw new Failed('gone', 'Weg.')
    })
    router.handle(recent, () => Promise.reject(new TypeError('x ist kein Ordner.')))

    const withKind: unknown = await Promise.resolve(handlers.get('test.open')?.(fromApp, '/a')).catch((error) => error)
    const plain: unknown = await Promise.resolve(handlers.get('test.recent')?.(fromApp)).catch((error) => error)

    expect(remoteFailure(withKind)).toEqual({ kind: 'gone', message: 'Weg.' })
    expect(remoteFailure(plain)).toEqual({ kind: 'unexpected', message: 'x ist kein Ordner.' })
  })

  it('protokolliert einen Fehler eines Handlers ohne Art, einen mit Art nicht (reliability/09)', async () => {
    const { ipc, handlers } = fakeIpc()
    const log = vi.fn()
    const router = createRouter(ipc, isAppFrame, log)
    const thrown = new Error("ENOENT: no such file or directory, open '/home/nutzer/projekt/.scratch/a.md'")
    router.handle(open, () => {
      throw thrown
    })
    router.handle(recent, () => {
      throw new Failed('busy', 'Gerade nicht.')
    })

    const rejected: unknown = await Promise.resolve(handlers.get('test.open')?.(fromApp, '/a')).catch((error) => error)
    await Promise.resolve(handlers.get('test.recent')?.(fromApp)).catch(() => undefined)

    // Im Protokoll steht der Fehler selbst; ein Fehler mit Art ist ein Ergebnis und steht dort nicht.
    expect(log).toHaveBeenCalledTimes(1)
    expect(log).toHaveBeenCalledWith('Anfrage test.open', thrown)
    // Über IPC geht er als `unexpected`; was die Oberfläche daraus zeigt, prüft
    // `tests/unit/renderer/src/errors/readable-error.node.test.ts` mit demselben Text.
    expect(remoteFailure(rejected)).toEqual({ kind: 'unexpected', message: thrown.message })
  })

  it('lehnt auf Englisch ab, wenn die App Englisch spricht', async () => {
    const { ipc, handlers } = fakeIpc()
    createRouter(ipc, isAppFrame, vi.fn()).handle(open, vi.fn())
    useLanguage('en')
    try {
      await expect(handlers.get('test.open')?.(fromApp, '/a', '/b')).rejects.toThrow(
        'Invalid input for test.open: more than one argument'
      )
      await expect(handlers.get('test.open')?.(fromElsewhere, '/projekt')).rejects.toThrow(
        'Unknown sender for test.open.'
      )
    } finally {
      useLanguage('de')
    }
  })

  it('meldet den Handler mit dispose wieder ab', () => {
    const { ipc, handlers } = fakeIpc()
    const registration = createRouter(ipc, isAppFrame, vi.fn()).handle(open, vi.fn())

    registration.dispose()

    expect(handlers.has('test.open')).toBe(false)
  })
})

describe('Router für Nachrichten', () => {
  it('ruft den Empfänger mit geprüfter Eingabe', () => {
    const { ipc, listeners } = fakeIpc()
    const listener = vi.fn()
    createRouter(ipc, isAppFrame, vi.fn()).on(write, listener)

    listeners.get('test.write')?.(fromApp, { id: 's1', data: 'ls' })

    expect(listener).toHaveBeenCalledWith({ id: 's1', data: 'ls' }, fromApp.sender)
  })

  it('fängt einen Handler, der wirft, und einen, der ablehnt: Protokoll und Hinweis, keine unbehandelte Ausnahme', async () => {
    const { ipc, listeners } = fakeIpc()
    const log = vi.fn()
    const notice = vi.fn()
    const router = createRouter(ipc, isAppFrame, log, notice)
    router.on(write, () => {
      throw new Error('wirft')
    })
    router.on(message('test.later', { in: none }), () => Promise.reject(new Error('lehnt ab')))

    expect(() => listeners.get('test.write')?.(fromApp, { id: 's1', data: 'ls' })).not.toThrow()
    listeners.get('test.later')?.(fromApp)
    await new Promise((resolve) => setTimeout(resolve))

    expect(log).toHaveBeenCalledTimes(2)
    expect(log).toHaveBeenCalledWith('Nachricht test.write', new Error('wirft'))
    expect(log).toHaveBeenCalledWith('Nachricht test.later', new Error('lehnt ab'))
    expect(notice).toHaveBeenCalledTimes(2)
    expect(notice).toHaveBeenCalledWith(fromApp.sender, new Error('wirft'))
  })

  it('scheitert der Hinweis an das Fenster, steht auch das im Protokoll, nicht auf der Konsole (architecture/120)', () => {
    const { ipc, listeners } = fakeIpc()
    const log = vi.fn()
    const console = vi.spyOn(globalThis.console, 'error').mockImplementation(() => {})
    const router = createRouter(ipc, isAppFrame, log, () => {
      throw new Error('Fenster weg')
    })
    router.on(write, () => {
      throw new Error('wirft')
    })

    expect(() => listeners.get('test.write')?.(fromApp, { id: 's1', data: 'ls' })).not.toThrow()

    expect(log.mock.calls).toEqual([
      ['Nachricht test.write', new Error('wirft')],
      ['Hinweis test.write', new Error('Fenster weg')]
    ])
    expect(console).not.toHaveBeenCalled()
    console.mockRestore()
  })

  it('verwirft falsch geformte Nachrichten und solche von fremden Absendern', () => {
    const { ipc, listeners } = fakeIpc()
    const log = vi.fn()
    const listener = vi.fn()
    createRouter(ipc, isAppFrame, log).on(write, listener)

    listeners.get('test.write')?.(fromApp, { id: 's1' })
    listeners.get('test.write')?.(fromElsewhere, { id: 's1', data: 'ls' })

    expect(listener).not.toHaveBeenCalled()
    expect(log).toHaveBeenCalledTimes(2)
  })
})

describe('Router für einen Bereich (architecture/95)', () => {
  const area = {
    open,
    write,
    later: message('test.later', { in: none }),
    changed: event('test.changed', v.string(), { role: 'state' })
  }

  it('meldet Anfragen und Nachrichten an, Ereignisse nicht, und meldet mit dispose alle ab', async () => {
    const { ipc, handlers, listeners } = fakeIpc()
    const written = vi.fn()
    const registration = createRouter(ipc, isAppFrame, vi.fn()).area(area, {
      open: (path) => `offen: ${path}`,
      write: written,
      later: () => undefined
    })

    await expect(handlers.get('test.open')?.(fromApp, '/projekt')).resolves.toBe('offen: /projekt')
    listeners.get('test.write')?.(fromApp, { id: 's1', data: 'ls' })
    expect(written).toHaveBeenCalledWith({ id: 's1', data: 'ls' }, fromApp.sender)
    expect([...handlers.keys(), ...listeners.keys()].sort()).toEqual(['test.later', 'test.open', 'test.write'])

    registration.dispose()
    expect([...handlers.keys(), ...listeners.keys()]).toEqual([])
  })

  it('gibt eine abgelehnte Nachricht ans Protokoll wie on', async () => {
    const { ipc, listeners } = fakeIpc()
    const log = vi.fn()
    createRouter(ipc, isAppFrame, log).area(area, {
      open: () => '',
      write: () => undefined,
      later: () => Promise.reject(new Error('lehnt ab'))
    })

    listeners.get('test.later')?.(fromApp)
    await new Promise((resolve) => setTimeout(resolve))

    expect(log).toHaveBeenCalledWith('Nachricht test.later', new Error('lehnt ab'))
  })

  it('verlangt je Anfrage und Nachricht einen Handler, schon beim Übersetzen', () => {
    const { ipc } = fakeIpc()
    const router = createRouter(ipc, isAppFrame, vi.fn())

    // @ts-expect-error `later` fehlt: Ein Eintrag ohne Handler ist ein Fehler des Übersetzers.
    expect(() => router.area(area, { open: () => '', write: () => undefined })).toThrow('test.later')
    // @ts-expect-error Ein Ereignis hat keinen Handler, ein unbekannter Name auch nicht.
    router.area(area, { open: () => '', write: () => undefined, later: () => undefined, changed: () => undefined })
  })
})

describe('Vertrag Umgebungen', () => {
  it('öffnet keine Umgebung für eine falsch geformte Eingabe', async () => {
    const { ipc, handlers } = fakeIpc()
    const openEnvironment = vi.fn()
    createRouter(ipc, isAppFrame, vi.fn()).handle(environments.open, openEnvironment)

    for (const input of [undefined, '', 42, { path: '/projekt' }]) {
      await expect(handlers.get('environments.open')?.(fromApp, input)).rejects.toThrow('Ungültige Eingabe')
    }
    expect(openEnvironment).not.toHaveBeenCalled()

    await handlers.get('environments.open')?.(fromApp, '/projekt')
    expect(openEnvironment).toHaveBeenCalledWith('/projekt', fromApp.sender)
  })
})

describe('Meldung bei falscher Eingabe', () => {
  it('nennt, was erwartet war, aber nicht, was kam', async () => {
    const { ipc, handlers } = fakeIpc()
    const log = vi.fn()
    const save = request('test.save', { in: v.object({ id: v.string(), data: v.string() }), out: nothing })
    createRouter(ipc, isAppFrame, log).handle(save, vi.fn())

    const error: unknown = await Promise.resolve(
      handlers.get('test.save')?.(fromApp, { id: 'geheim-id', data: 7, extra: 'geheime Eingabe' })
    ).catch((caught: unknown) => caught)

    expect(String(error)).toContain('data: erwartet string')
    expect(String(error)).not.toContain('geheim')
    expect(String(error)).not.toContain('7')
  })
})
