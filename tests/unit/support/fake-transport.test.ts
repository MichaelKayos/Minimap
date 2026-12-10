import { describe, expect, expectTypeOf, it } from 'vitest'
import { contract } from '../../../src/shared/contract'
import { remoteFailure } from '../../../src/shared/failure'
import { createFakeTransport } from '../../support/fake-transport'

describe('Fake-Transport gegen den Vertrag', () => {
  it('Typ: answer und emit nehmen die Typen des Eintrags', () => {
    // Nur der Typprüfung wegen; der Rumpf läuft nie.
    const typesOnly = (): void => {
      const { answer, emit } = createFakeTransport()
      answer(contract.app.claudeStatus, () => ({ state: 'ok' }))
      answer(contract.app.language, (input) => {
        expectTypeOf(input).toEqualTypeOf<undefined>()
        return 'de'
      })
      // @ts-expect-error `claudeStatus` antwortet mit einem `ClaudeStatus`, nicht mit `{ ok: true }`.
      answer(contract.app.claudeStatus, () => ({ ok: true }))
      // @ts-expect-error Der Wert eines Ereignisses hat den Typ des Eintrags.
      emit(contract.app.claudeStatusChanged, { ok: true })
      // @ts-expect-error Eine Anfrage ist kein Ereignis.
      emit(contract.app.claudeStatus, { state: 'ok' })
    }
    expect(typesOnly).toBeTypeOf('function')
  })

  it('wirft bei einem Kanal, den der Vertrag nicht kennt', async () => {
    const fake = createFakeTransport()

    await expect(fake.transport.invoke('gibt.es.nicht', undefined)).rejects.toThrow()
    expect(
      remoteFailure(await fake.transport.invoke('gibt.es.nicht', undefined).catch((error: unknown) => error))?.kind
    ).toBe('unexpected')
    expect(() => fake.transport.send('gibt.es.nicht', undefined)).toThrow('gibt.es.nicht')
    expect(() => fake.transport.on('gibt.es.nicht', () => {})).toThrow('gibt.es.nicht')
    expect(() => fake.answerChannel('gibt.es.nicht', () => undefined)).toThrow('gibt.es.nicht')
    expect(() => fake.emitChannel('gibt.es.nicht', 1)).toThrow('gibt.es.nicht')
  })

  it('weist eine ungültige Eingabe ab, ohne den Handler zu rufen', async () => {
    const fake = createFakeTransport()
    const received: unknown[] = []
    fake.answer(contract.preview.show, (input) => void received.push(input))

    const error: unknown = await fake.transport
      .invoke(contract.preview.show.channel, { slot: 'kein-slot' })
      .catch((e: unknown) => e)

    expect(remoteFailure(error)?.message).toContain(contract.preview.show.channel)
    expect(received).toEqual([])
  })

  it('gibt Eingaben, Ergebnisse und Ereignisse als Kopie weiter', async () => {
    const fake = createFakeTransport()
    const result = { state: 'ok' } as const
    const seen: unknown[] = []
    fake.answer(contract.app.claudeStatus, () => result)
    await fake.transport.on(contract.app.claudeStatusChanged.channel, (value) => seen.push(value))

    const answer = await fake.transport.invoke(contract.app.claudeStatus.channel, undefined)
    fake.emit(contract.app.claudeStatusChanged, result)

    expect(answer).toEqual(result)
    expect(answer).not.toBe(result)
    expect(seen[0]).toEqual(result)
    expect(seen[0]).not.toBe(result)
  })

  it('lehnt eine Anfrage ab, deren Ergebnis nicht zum Schema passt (technik/125)', async () => {
    const fake = createFakeTransport()
    fake.answerChannel(contract.app.claudeStatus.channel, () => ({ state: 'unbekannt' }))

    const error: unknown = await fake.transport
      .invoke(contract.app.claudeStatus.channel, undefined)
      .catch((e: unknown) => e)

    expect(remoteFailure(error)?.message).toContain(
      `Ergebnis ${contract.app.claudeStatus.channel} passt nicht zum Vertrag`
    )
  })

  it('wirft bei einem Ereignis, dessen Wert nicht zum Schema passt, und meldet es nicht (technik/125)', async () => {
    const fake = createFakeTransport()
    const seen: unknown[] = []
    await fake.transport.on(contract.sessions.changed.channel, (value) => seen.push(value))

    expect(() => fake.emitChannel(contract.sessions.changed.channel, { revision: 1, sessions: [{ id: 'a' }] })).toThrow(
      `Ereignis ${contract.sessions.changed.channel} passt nicht zum Vertrag: sessions.0.cwd`
    )
    expect(() => fake.emitChannel(contract.settings.changed.channel, { key: 'sidebarWidth', value: '240' })).toThrow(
      'passt nicht zum Vertrag'
    )
    expect(seen).toEqual([])
  })

  it('lässt passende Ergebnisse und Ereignisse durch, auch Bytes (technik/125)', async () => {
    const fake = createFakeTransport()
    const data = new Uint8Array([1, 2, 3])
    const seen: unknown[] = []
    fake.answer(contract.workflow.ticketImage, () => ({ kind: 'image', mimeType: 'image/png', data }))
    await fake.transport.on(contract.preview.update.channel, (value) => seen.push(value))

    const image = await fake.transport.invoke(contract.workflow.ticketImage.channel, {
      ticket: 'a/issues/01.md',
      src: 'x.png'
    })
    fake.emit(contract.preview.update, {
      slot: 'p1',
      path: 'a.png',
      preview: { kind: 'image', mimeType: 'image/png', data }
    })

    expect(image).toEqual({ kind: 'image', mimeType: 'image/png', data })
    expect(seen).toHaveLength(1)
  })
})
