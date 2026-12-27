/**
 * Der Router gibt die Verbindung weiter (architecture/112, ADR 0024): Jeder
 * Handler bekommt den Absender als `Connection`. Welche Arten von Verbindungen
 * ein Eintrag annimmt, steht an ihm (`clients`, architecture/113); ohne Angabe
 * nur Fenster. Eine andere Art weist der Router ab, bevor er die Eingabe prüft,
 * und der Handler bekommt den Typ der Verbindung, den die Liste zulässt.
 */
import * as v from 'valibot'
import { describe, expect, it, vi } from 'vitest'
import { message, none, request } from '@src/shared/contract/define'
import { Failed } from '@src/shared/failure'
import type { Router } from '@src/main/ipc/router'
import type { Connection, WindowConnection } from '@src/main/ports/connection'
import { fakeConnection, fakePage } from '@tests/fakes/connection'
import { routeHarness } from '@tests/support/route-harness'

const kind = request('test.kind', { in: none, out: v.string(), clients: ['window', 'extension-host'] })
const focus = request('test.focus', { in: none, out: v.number(), clients: ['window', 'extension-host'] })
const onlyWindow = request('test.only-window', { in: v.string(), out: v.number() })
const note = message('test.note', { in: v.string() })

/** Was jede Verbindung kann. */
const kindOf = (_input: undefined, sender: Connection): string => sender.kind
/** Was nur ein Fenster kann, etwa den Fokus holen. */
const pageOf = (_input: undefined, sender: WindowConnection): number => sender.pageId

/** Was der Router bei einer Anfrage wirft, als Wert. */
const rejection = (pending: Promise<unknown>): Promise<unknown> =>
  pending.then(
    () => undefined,
    (error) => error
  )

describe('Router gibt die Verbindung weiter', () => {
  it('reicht dem Handler den Absender, auch eine Verbindung ohne Fenster, wenn der Eintrag sie nennt', async () => {
    const harness = routeHarness<Connection>((router) => router.area({ kind }, { kind: kindOf }))

    expect(await harness.call(kind, undefined, fakeConnection('erweiterungen-1', 'extension-host'))).toBe(
      'extension-host'
    )
    expect(await harness.call(kind, undefined, fakePage(3))).toBe('window')
  })

  it('meldet eine Route, die ein Fenster braucht, nur an, wenn der Eintrag nur Fenster nennt oder der Router nur Fenster kennt', async () => {
    const forAny = (router: Router<{ sender: Connection }>): void => {
      // @ts-expect-error Der Eintrag nennt auch den Erweiterungs-Host: kein WindowConnection für den Handler.
      router.area({ focus }, { focus: pageOf })
      // @ts-expect-error Ebenso einzeln.
      router.handle(focus, pageOf)
      // Ohne `clients` nur Fenster: Der Handler bekommt eine WindowConnection, auch an einem Router für jede Verbindung.
      router.handle(onlyWindow, (_input, sender) => sender.pageId)
    }
    const harness = routeHarness<WindowConnection>((router) => router.area({ focus }, { focus: pageOf }))

    expect(forAny).toBeTypeOf('function')
    expect(await harness.call(focus, undefined, fakePage(7))).toBe(7)
  })
})

describe('Router prüft die Art der Verbindung (architecture/113)', () => {
  it('ohne `clients` nimmt ein Eintrag nur Fenster an', () => {
    expect(onlyWindow.clients).toEqual(['window'])
    expect(note.clients).toEqual(['window'])
    expect(kind.clients).toEqual(['window', 'extension-host'])
  })

  it('weist eine fremde Art mit `refused` ab, vor der Prüfung der Eingabe und ohne Handler', async () => {
    const handler = vi.fn(() => 1)
    const harness = routeHarness<Connection>((router) => router.handle(onlyWindow, handler))

    // Die Eingabe passt nicht zum Schema: Trotzdem kommt die Ablehnung der Art, nicht die der Eingabe.
    const thrown = await rejection(
      harness.call(onlyWindow, 42 as unknown as string, fakeConnection('erweiterungen-1', 'extension-host'))
    )

    expect(thrown).toBeInstanceOf(Failed)
    expect((thrown as Failed).failure.kind).toBe('refused')
    expect((thrown as Failed).failure.message).toContain('extension-host')
    expect(handler).not.toHaveBeenCalled()
  })

  it('protokolliert die Ablehnung ohne die Eingabe', async () => {
    const harness = routeHarness<Connection>((router) => router.handle(onlyWindow, () => 1))

    await rejection(harness.call(onlyWindow, 'geheimer Inhalt', fakeConnection('lokal-1', 'local')))

    expect(harness.log).toHaveBeenCalledTimes(1)
    const [operation, error] = harness.log.mock.calls[0] ?? []
    expect(operation).toBe('Anfrage test.only-window')
    expect(error).toBeInstanceOf(Failed)
    expect(JSON.stringify([operation, String(error), (error as Failed).failure])).not.toContain('geheimer Inhalt')
  })

  it('weist eine Nachricht einer fremden Art ab, ohne Handler und ohne Hinweis an die Verbindung', () => {
    const handler = vi.fn()
    const harness = routeHarness<Connection>((router) => router.on(note, handler))

    harness.send(note, 'geheimer Inhalt', fakeConnection('erweiterungen-1', 'extension-host'))

    expect(handler).not.toHaveBeenCalled()
    expect(harness.messageFailed).not.toHaveBeenCalled()
    expect(harness.log).toHaveBeenCalledWith('Nachricht test.note', expect.any(Failed))
    expect(JSON.stringify(harness.log.mock.calls)).not.toContain('geheimer Inhalt')
  })

  it('lässt ein Fenster zu einem Eintrag ohne `clients` durch', async () => {
    const harness = routeHarness<Connection>((router) => router.handle(onlyWindow, (text) => text.length))

    expect(await harness.call(onlyWindow, 'abc', fakePage(1))).toBe(3)
    expect(harness.log).not.toHaveBeenCalled()
  })
})
