import { describe, expect, it, vi } from 'vitest'
import type { NativeDraft } from '@src/shared/contract/native'
import type { NativeReason } from '@src/shared/sessions/native-values'
import { chainGates, settledAs, type ContextGate } from '@src/main/work-contexts/sessions'
import { sid } from '@tests/fakes/session-id'

const sending = { entry: { environment: '/projekt/a' }, snapshot: { sessionId: 's1', providerId: 'p', accountId: 'k' } }
const draft = (count: number): NativeDraft => ({
  sessionId: sid('s1'),
  commandId: 'c1',
  options: { model: 'm', effort: null, profile: 'read-only' },
  prompt: 'Weiter',
  references: [],
  attachments: Array.from({ length: count }, (_, index) => ({ name: `eigene-${index}.md`, text: 'x' }))
})

/** Ein Gate, das einen Anhang beilegt oder ablehnt, und festhält, wie es abgerechnet wurde. */
function fakeGate(name: string, options: { refuse?: NativeReason; allowed?: boolean } = {}) {
  const settle = vi.fn(
    async (_reply: { value: unknown } | { reason: NativeReason }, _handedOver?: boolean) => undefined
  )
  const gate: ContextGate = {
    async prepare(_item, input) {
      if (options.refuse) return { reason: options.refuse }
      const attachments = [...(input.attachments ?? []), { name: `${name}.md`, text: name }]
      return { draft: { ...input, attachments }, allowed: async () => options.allowed ?? true, settle }
    }
  }
  return { gate, settle }
}

describe('Grundkontext und Wissensquellen auf einem Auftrag (Tickets 58 und 63)', () => {
  it('reicht den Entwurf weiter, erlaubt nur, wenn beide erlauben, und rechnet beide ab', async () => {
    const base = fakeGate('basis')
    const source = fakeGate('quelle', { allowed: false })
    const prepared = await chainGates([base.gate, source.gate]).prepare(sending, draft(0))
    if ('reason' in prepared) throw new Error(prepared.reason)
    expect(prepared.draft.attachments?.map((attachment) => attachment.name)).toEqual(['basis.md', 'quelle.md'])
    expect(await prepared.allowed()).toBe(false)
    await prepared.settle({ value: true })
    expect(base.settle).toHaveBeenCalledWith({ value: true }, true)
    expect(source.settle).toHaveBeenCalledWith({ value: true }, true)
  })

  it('reicht weiter, ob der Auftrag den Anbieter erreicht hat', async () => {
    const base = fakeGate('basis')
    const source = fakeGate('quelle')
    const prepared = await chainGates([base.gate, source.gate]).prepare(sending, draft(0))
    if ('reason' in prepared) throw new Error(prepared.reason)
    await prepared.settle({ reason: 'storage' }, false)
    expect(base.settle).toHaveBeenCalledWith({ reason: 'storage' }, false)
    expect(source.settle).toHaveBeenCalledWith({ reason: 'storage' }, false)
  })

  it('gibt die Vormerkung des Grundkontexts frei, wenn die Quellen ablehnen', async () => {
    const base = fakeGate('basis')
    const source = fakeGate('quelle', { refuse: 'permission-required' })
    expect(await chainGates([base.gate, source.gate]).prepare(sending, draft(0))).toEqual({
      reason: 'permission-required'
    })
    expect(base.settle).toHaveBeenCalledWith({ reason: 'invalid' })
  })

  it('prüft die Grenze von 8 Anhängen auf der Endliste, nicht je Gate', async () => {
    const base = fakeGate('basis')
    const source = fakeGate('quelle')
    // 7 eigene Anhänge: Jedes Gate allein bliebe bei 8, beide zusammen ergäben 9.
    expect(await chainGates([base.gate, source.gate]).prepare(sending, draft(7))).toEqual({ reason: 'invalid' })
    expect(base.settle).toHaveBeenCalledWith({ reason: 'invalid' })
    expect(source.settle).toHaveBeenCalledWith({ reason: 'invalid' })
    const fits = await chainGates([base.gate, source.gate]).prepare(sending, draft(6))
    expect(fits).toMatchObject({ draft: { attachments: expect.any(Array) } })
  })
})

describe('Abrechnung nach der Antwort des Anbieters (Tickets 58, 63, 70; D22)', () => {
  it('rechnet eine Annahme als gesendet ab', () => {
    expect(settledAs({ value: true })).toBe('sent')
  })

  it('rechnet einen nach dem Anbieter nicht gesicherten Auftrag als ungewiss ab: Er kann angekommen sein', () => {
    expect(settledAs({ reason: 'storage' }, true)).toBe('unclear')
    // Auch `saveNative` meldet nach dem Anbieter `unsupported-version`, wenn es nicht schreiben durfte.
    expect(settledAs({ reason: 'unsupported-version' }, true)).toBe('unclear')
    expect(settledAs({ reason: 'unclear' }, true)).toBe('unclear')
  })

  it('rechnet einen Speicherfehler vor dem Anbieter als abgelehnt ab: Nichts ging hinaus', () => {
    expect(settledAs({ reason: 'storage' }, false)).toBe('refused')
    expect(settledAs({ reason: 'unsupported-version' }, false)).toBe('refused')
  })

  it('bleibt ohne Angabe des Zeitpunkts bei ungewiss, der sicheren Richtung', () => {
    expect(settledAs({ reason: 'storage' })).toBe('unclear')
    expect(settledAs({ reason: 'unclear' }, false)).toBe('unclear')
  })

  it('rechnet nur eine klare Ablehnung vor dem Versand als nie gesendet ab', () => {
    for (const reason of ['invalid', 'busy', 'permission-required', 'connection-lost', 'missing'] as const)
      expect(settledAs({ reason })).toBe('refused')
  })
})
