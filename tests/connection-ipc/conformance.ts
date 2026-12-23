/**
 * Konformitätssuite der Serverseite (architecture/114, ADR 0024): was der
 * echte Router über einen `ConnectionIpc` zusagt, ob der Ersatz im Speicher
 * (`tests/fakes/connection-ipc.ts`) oder später der MessagePort
 * (architecture/115). Eine Umsetzung bringt die Naht und einen Weg, als
 * Client eine Verbindung zu öffnen; die Suite schickt rohe Rahmen und liest,
 * was zurückkommt.
 *
 * Geprüft: kein Rahmen vor `welcome`, ein `hello` mit falschem Build oder
 * falscher Fassung und ein Rahmen, der nicht passt, schließen mit Grund;
 * Reihenfolge, Ereignis vor Antwort, markierte Fehler, unbekannter Kanal,
 * fremde Art, und das Schließen beendet den Bereich.
 */
import * as v from 'valibot'
import { describe, expect, it, vi } from 'vitest'
import { connectionIdSchema } from '@src/shared/brands'
import { event, message, none, request } from '@src/shared/contract/define'
import { PROTOCOL, type CloseReason, type FrameStream } from '@src/shared/contract/frames'
import { Failed, ipcError, remoteFailure } from '@src/shared/failure'
import { createRouter, type Router } from '@src/main/ipc/router'
import type { RouterIpc } from '@src/main/ports/app-shell'
import type { Connection } from '@src/main/ports/connection'
import type { ConnectionIpc } from '@src/main/ports/connection-ipc'
import { publish } from '@src/main/page/publish'

export interface ServedConnections {
  readonly ipc: ConnectionIpc
  /** Ein Client verbindet sich; zurück kommt sein Ende des Stroms. */
  open(): FrameStream<unknown>
}

const ANY = ['window', 'extension-host', 'local'] as const
const area = {
  ask: request('t.ask', { in: v.optional(v.number()), out: v.string(), clients: [...ANY] }),
  note: message('t.note', { in: v.number(), clients: [...ANY] }),
  windowOnly: request('t.window-only', { in: none, out: v.string() }),
  changed: event('t.changed', v.number(), { role: 'state' })
}

const BUILD = 'build-1'
const boot = { host: { id: 'linux' }, language: 'de' } as const

/** Der Router ohne Fenster: `ipcMain` gibt es hier nicht. */
const noWindows: RouterIpc<{ sender: Connection }> = {
  handle: () => {},
  removeHandler: () => {},
  on: () => {},
  removeListener: () => {}
}

/** Was beim Client ankommt. */
interface Peer {
  readonly frames: unknown[]
  reason: CloseReason | undefined
  post(frame: unknown): void
  close(): void
}

function peerOf(stream: FrameStream<unknown>): Peer {
  const peer: Peer = {
    frames: [],
    reason: undefined,
    post: (frame) => stream.post(frame),
    close: () => stream.close('closed')
  }
  stream.receive({
    frame: (value) => void peer.frames.push(value),
    closed: (reason) => void (peer.reason = reason)
  })
  return peer
}

const hello = (build = BUILD, protocol = PROTOCOL) => ({ type: 'hello', protocol, build })

export function connectionIpcConformance(
  name: string,
  create: () => ServedConnections | Promise<ServedConnections>
): void {
  async function serve(register: (router: Router<{ sender: Connection }>) => void = () => {}) {
    const served = await create()
    const log = vi.fn<(operation: string, error: unknown) => void>()
    const endScopeOf = vi.fn<(connection: Pick<Connection, 'id'>) => void>()
    const opened: Connection[] = []
    const router = createRouter(noWindows, () => false, log)
    register(router)
    const serving = router.serve(served.ipc, {
      build: BUILD,
      boot,
      scopes: { endScopeOf },
      opened: (connection) => void opened.push(connection)
    })
    /** Ein Client, schon begrüßt. */
    const welcomed = async (): Promise<Peer> => {
      const peer = peerOf(served.open())
      peer.post(hello())
      await vi.waitFor(() => expect(peer.frames).toHaveLength(1))
      return peer
    }
    return { served, log, endScopeOf, opened, serving, welcomed }
  }

  describe(`Serverseite über Rahmen: ${name}`, () => {
    it('begrüßt ein passendes hello mit der Kennung des Kerns und dem Stand beim Laden', async () => {
      const { welcomed, opened } = await serve()

      const peer = await welcomed()

      expect(peer.frames[0]).toMatchObject({ type: 'welcome', boot })
      const { connection } = peer.frames[0] as { connection: unknown }
      expect(v.is(connectionIdSchema, connection)).toBe(true)
      expect(opened.map((it) => it.id)).toEqual([connection])
      expect(opened[0]?.kind).not.toBe('window')
    })

    it('vor dem welcome läuft keine Anfrage: Die Verbindung schließt mit hello-missing', async () => {
      const handler = vi.fn(() => 'ja')
      const { served } = await serve((router) => router.handle(area.ask, handler))
      const peer = peerOf(served.open())

      peer.post({ type: 'req', id: 1, channel: 't.ask', input: 1 })

      await vi.waitFor(() => expect(peer.reason).toBe('hello-missing'))
      expect(peer.frames).toEqual([])
      expect(handler).not.toHaveBeenCalled()
    })

    it.each([
      ['build-mismatch', hello('build-2')],
      ['protocol-mismatch', hello(BUILD, PROTOCOL + 1)],
      ['invalid-frame', { type: 'hello', protocol: PROTOCOL }],
      ['invalid-frame', 'kein Rahmen']
    ])('ein hello, das nicht passt, schließt mit %s', async (reason, frame) => {
      const { served, opened } = await serve()
      const peer = peerOf(served.open())

      peer.post(frame)

      await vi.waitFor(() => expect(peer.reason).toBe(reason))
      expect(peer.frames).toEqual([])
      expect(opened).toEqual([])
    })

    it('ein Rahmen, der nicht passt, schließt auch nach dem welcome, und der Bereich endet', async () => {
      const { welcomed, endScopeOf, opened } = await serve()
      const peer = await welcomed()

      peer.post({ type: 'req', id: -1, channel: 't.ask' })

      await vi.waitFor(() => expect(peer.reason).toBe('invalid-frame'))
      expect(endScopeOf).toHaveBeenCalledWith(opened[0])
      expect(opened[0]?.isClosed()).toBe(true)
    })

    it('ein zweites hello passt nicht', async () => {
      const { welcomed } = await serve()
      const peer = await welcomed()

      peer.post(hello())

      await vi.waitFor(() => expect(peer.reason).toBe('invalid-frame'))
    })

    it('Reihenfolge: Nachrichten und Anfragen laufen in der Reihenfolge des Eingangs', async () => {
      const received: unknown[] = []
      const { welcomed } = await serve((router) => {
        router.handle(area.ask, (input) => {
          received.push(input)
          return 'ja'
        })
        router.on(area.note, (input) => void received.push(input))
      })
      const peer = await welcomed()

      peer.post({ type: 'msg', channel: 't.note', input: 1 })
      peer.post({ type: 'req', id: 1, channel: 't.ask', input: 2 })
      peer.post({ type: 'msg', channel: 't.note', input: 3 })
      peer.post({ type: 'req', id: 2, channel: 't.ask', input: 4 })

      await vi.waitFor(() => expect(peer.frames).toHaveLength(3))
      expect(received).toEqual([1, 2, 3, 4])
      expect(peer.frames.slice(1)).toEqual([
        { type: 'res', id: 1, output: 'ja' },
        { type: 'res', id: 2, output: 'ja' }
      ])
    })

    it('ein Ereignis, das der Kern vor der Antwort sendet, kommt vor der Antwort', async () => {
      const { welcomed } = await serve((router) =>
        router.handle(area.ask, async (_input, sender) => {
          publish(sender, area.changed, 1)
          await Promise.resolve()
          publish(sender, area.changed, 2)
          return 'ja'
        })
      )
      const peer = await welcomed()

      peer.post({ type: 'req', id: 7, channel: 't.ask' })

      await vi.waitFor(() => expect(peer.frames).toHaveLength(4))
      expect(peer.frames.slice(1)).toEqual([
        { type: 'evt', channel: 't.changed', value: 1 },
        { type: 'evt', channel: 't.changed', value: 2 },
        { type: 'res', id: 7, output: 'ja' }
      ])
    })

    it('markierte Fehler: Ein Fehler mit Art behält sie, einer ohne Art kommt als unexpected', async () => {
      const { welcomed } = await serve((router) =>
        router.handle(area.ask, (input) => {
          if (input === 1) throw new Failed('gone', 'Weg.')
          throw new TypeError('x ist kein Ordner.')
        })
      )
      const peer = await welcomed()

      peer.post({ type: 'req', id: 1, channel: 't.ask', input: 1 })
      peer.post({ type: 'req', id: 2, channel: 't.ask', input: 2 })

      await vi.waitFor(() => expect(peer.frames).toHaveLength(3))
      expect(peer.frames[1]).toEqual({ type: 'err', id: 1, error: ipcError(new Failed('gone', 'Weg.')).message })
      const plain = peer.frames[2] as { error: string }
      expect(remoteFailure(plain.error)).toEqual({ kind: 'unexpected', message: 'x ist kein Ordner.' })
    })

    it('unbekannter Kanal: Eine Anfrage bekommt einen Fehler der Art unexpected, die Verbindung bleibt', async () => {
      const { welcomed, log } = await serve((router) => router.handle(area.ask, () => 'ja'))
      const peer = await welcomed()

      peer.post({ type: 'msg', channel: 't.unknown', input: 1 })
      peer.post({ type: 'req', id: 1, channel: 't.unknown' })
      peer.post({ type: 'req', id: 2, channel: 't.ask' })

      await vi.waitFor(() => expect(peer.frames).toHaveLength(3))
      const unknown = peer.frames[1] as { type: string; id: number; error: string }
      expect(unknown).toMatchObject({ type: 'err', id: 1 })
      expect(remoteFailure(unknown.error)?.kind).toBe('unexpected')
      expect(peer.frames[2]).toEqual({ type: 'res', id: 2, output: 'ja' })
      expect(peer.reason).toBeUndefined()
      expect(log).toHaveBeenCalled()
    })

    it('eine Art, die der Eintrag nicht nennt, bekommt refused, ohne Handler', async () => {
      const handler = vi.fn(() => 'ja')
      const { welcomed } = await serve((router) => router.handle(area.windowOnly, handler))
      const peer = await welcomed()

      peer.post({ type: 'req', id: 1, channel: 't.window-only' })

      await vi.waitFor(() => expect(peer.frames).toHaveLength(2))
      expect(remoteFailure((peer.frames[1] as { error: string }).error)?.kind).toBe('refused')
      expect(handler).not.toHaveBeenCalled()
    })

    it('Schließen beendet den Bereich: Die Verbindung ist zu und bekommt nichts mehr', async () => {
      const { welcomed, endScopeOf, opened } = await serve()
      const peer = await welcomed()
      const [connection] = opened

      peer.close()

      await vi.waitFor(() => expect(endScopeOf).toHaveBeenCalledTimes(1))
      expect(endScopeOf).toHaveBeenCalledWith(connection)
      expect(connection?.isClosed()).toBe(true)
    })

    it('der Abbau schließt jede offene Verbindung und nimmt keine neue mehr an', async () => {
      const { welcomed, serving, served, endScopeOf } = await serve()
      const peer = await welcomed()

      serving.dispose()
      const late = peerOf(served.open())
      late.post(hello())

      await vi.waitFor(() => expect(peer.reason).toBe('closed'))
      expect(endScopeOf).toHaveBeenCalledTimes(1)
      await new Promise((resolve) => setTimeout(resolve, 20))
      expect(late.frames).toEqual([])
    })
  })
}
