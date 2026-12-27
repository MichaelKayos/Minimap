/**
 * Die Zusagen am Typ `Transport` (`src/shared/contract/client.ts`) als Suite,
 * die jeder Transport bestehen muss: anmelden vor der ersten Anfrage,
 * Reihenfolge, Fehlerform und Abmelden. Der Aufrufer baut den Transport und
 * spielt den Hauptprozess hinter dem Router.
 */
import * as v from 'valibot'
import { describe, expect, it, vi } from 'vitest'
import { apiOf, connect, type Transport } from '@src/shared/contract/client'
import { event, message, request } from '@src/shared/contract/define'
import { Failed, ipcError, remoteFailure } from '@src/shared/failure'

export interface TransportUnderTest {
  readonly transport: Transport
  /**
   * Der Hauptprozess beantwortet Anfragen und Nachrichten eines Kanals. Wirft
   * der Handler, lehnt die Anfrage ab wie hinter dem Router.
   */
  handle(channel: string, handler: (input: unknown) => unknown): void
  /** Der Hauptprozess sendet ein Ereignis. */
  emit(channel: string, value: unknown): void
}

/** Die Einträge, die die Suite braucht; ein Fake-Transport bekommt sie als `entries`. */
export const area = {
  ask: request('t.ask', { in: v.optional(v.number()), out: v.string() }),
  note: message('t.note', { in: v.number() }),
  changed: event('t.changed', v.number(), { role: 'state' })
}

/** `create` darf asynchron sein: Ein Transport über Rahmen steht erst nach dem `welcome` (architecture/114). */
export function transportConformance(
  name: string,
  create: () => TransportUnderTest | Promise<TransportUnderTest>
): void {
  describe(`Zusagen des Transports: ${name}`, () => {
    it('Anmelden: Ein Ereignis, das der Hauptprozess vor der Antwort sendet, kommt nach der Anmeldung an, vor der Antwort', async () => {
      const { transport, handle, emit } = await create()
      const seen: string[] = []
      handle('t.ask', () => {
        emit('t.changed', 1)
        return 'ja'
      })

      await transport.on('t.changed', (value) => seen.push(`Ereignis ${String(value)}`))
      seen.push(`Antwort ${String(await transport.invoke('t.ask', undefined))}`)

      expect(seen).toEqual(['Ereignis 1', 'Antwort ja'])
    })

    it('Anmelden: Ein Ereignis direkt nach der ersten Anfrage kommt beim Abonnenten an', async () => {
      const { transport, handle, emit } = await create()
      handle('t.ask', () => {
        emit('t.changed', 7)
        return 'ja'
      })
      const connection = connect(transport, ['t.changed'])
      const api = apiOf(area, connection, connection.listen)
      const seen: number[] = []

      api.onChanged((value) => seen.push(value))
      await expect(api.ask()).resolves.toBe('ja')

      expect(seen).toEqual([7])
    })

    it('Reihenfolge: Nachrichten und Anfragen kommen in der Reihenfolge der Aufrufe an', async () => {
      const { transport, handle } = await create()
      const received: unknown[] = []
      handle('t.ask', (input) => {
        received.push(input)
        return 'ja'
      })
      handle('t.note', (input) => received.push(input))
      const connection = connect(transport, ['t.changed'])
      const api = apiOf(area, connection, connection.listen)

      api.note(1)
      const first = api.ask(2)
      api.note(3)
      api.note(4)
      await Promise.all([first, api.ask(5)])
      api.note(6)
      await api.ask(7)

      expect(received).toEqual([1, 2, 3, 4, 5, 6, 7])
    })

    it('Fehlerform: Eine Ablehnung ist ein Error mit dem markierten Fehler, ohne Vorsatz', async () => {
      const { transport, handle } = await create()
      handle('t.ask', (input) => {
        if (input === 1) throw new Failed('gone', 'Weg.')
        throw new TypeError('x ist kein Ordner.')
      })

      const withKind: unknown = await transport.invoke('t.ask', 1).catch((error: unknown) => error)
      const plain: unknown = await transport.invoke('t.ask', 2).catch((error: unknown) => error)

      expect(withKind).toBeInstanceOf(Error)
      expect((withKind as Error).message).toBe(ipcError(new Failed('gone', 'Weg.')).message)
      expect(remoteFailure(withKind)).toEqual({ kind: 'gone', message: 'Weg.' })
      expect(plain).toBeInstanceOf(Error)
      expect(remoteFailure(plain)).toEqual({ kind: 'unexpected', message: 'x ist kein Ordner.' })
    })

    it('Abmelden: Nach dem Abmelden kommt nichts mehr an, andere Abonnenten bekommen weiter', async () => {
      const { transport, emit } = await create()
      const connection = connect(transport, ['t.changed'])
      await connection.ready()
      const api = apiOf(area, connection, connection.listen)
      const first: number[] = []
      const second: number[] = []

      const stop = api.onChanged((value) => first.push(value))
      api.onChanged((value) => second.push(value))
      // Ein Transport über einen Strom stellt erst nach einem Takt zu: abwarten, nicht weniger erwarten.
      emit('t.changed', 1)
      await vi.waitFor(() => expect(second).toEqual([1]))
      stop()
      emit('t.changed', 2)
      await vi.waitFor(() => expect(second).toEqual([1, 2]))

      expect(first).toEqual([1])
      expect(second).toEqual([1, 2])
    })
  })
}
