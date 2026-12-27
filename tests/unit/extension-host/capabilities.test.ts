/**
 * Fähigkeiten im Erweiterungs-Host (erweiterungen/35): Ein Aufruf `extension-host.capability` geht an die Umsetzung
 * im Bündel des Haupt-Teils, geprüft mit den Schemas des Kerns. Was den Code der Methode nie erreicht, antwortet
 * `unavailable`; ein Start, der scheitert, `load-failed`; nie ein Wurf. Vor dem Code sagt der Host, wem ein Absturz
 * gälte. Bündel und Instanz sind Ersatzteile; den Weg über den Port prüft `run.test.ts`.
 */
import { describe, expect, it, vi } from 'vitest'
import { capabilityAnswers } from '@src/extension-host/capabilities'

const input = { environment: '/projekt', text: 'Hallo', target: 'human:local' }

function setup({
  impl = { deliver: async () => ({ value: { threadId: 't1' } }) } as unknown,
  offers = ['message-delivery'],
  ready = true,
  part = undefined as { reason: string } | undefined
} = {}) {
  const order: string[] = []
  const log = { error: vi.fn() }
  const replies: unknown[] = []
  const activate = vi.fn(async () => (order.push('activate'), ready))
  const answer = capabilityAnswers({
    instance: async (key) =>
      key === 'bote'
        ? {
            offers,
            part: async (name) => (order.push(`part ${name}`), part ?? { impl: { 'message-delivery': impl }[name] }),
            log
          }
        : undefined,
    activate,
    enter: (key) => void order.push(`enter ${key}`),
    reply: (call, reply) => void replies.push({ call, reply })
  })
  const call = async (over: Record<string, unknown> = {}) => {
    const before = replies.length
    answer({ call: 7, key: 'bote', capability: 'message-delivery', method: 'deliver', input, ...over } as never)
    await vi.waitFor(() => expect(replies.length).toBe(before + 1))
    return replies.at(-1)
  }
  return { call, order, log, activate }
}

describe('Fähigkeiten im Erweiterungs-Host (erweiterungen/35)', () => {
  it('der Aufruf geht an capabilities[message-delivery].deliver; erst starten, dann enter, dann der Code', async () => {
    const deliver = vi.fn(async () => ({ value: { threadId: 't1' } }))
    const { call, order } = setup({ impl: { deliver } })
    expect(await call()).toEqual({ call: 7, reply: { output: { value: { threadId: 't1' } } } })
    expect(deliver).toHaveBeenCalledWith(input)
    expect(order).toEqual(['activate', 'enter bote', 'part message-delivery'])
  })

  it('ungültige Eingabe erreicht den Code nicht (unavailable); ungültige Antwort und Wurf sind bei deliver uncertain', async () => {
    const deliver = vi.fn(async (): Promise<unknown> => ({ value: { threadId: '' } }))
    const { call, log } = setup({ impl: { deliver } })
    expect(await call({ input: { ...input, target: '' } })).toMatchObject({
      reply: { output: { reason: 'unavailable' } }
    })
    expect(deliver).not.toHaveBeenCalled()
    expect(await call()).toMatchObject({ reply: { output: { reason: 'uncertain' } } })
    deliver.mockRejectedValueOnce(new TypeError('Geheimnis'))
    expect(await call()).toMatchObject({ reply: { output: { reason: 'uncertain' } } })
    expect(log.error.mock.calls.flat().join(' ')).not.toContain('Geheimnis')
  })

  it('unbekannte Methode, auch aus dem Prototyp, und ein Bündel ohne Umsetzung: unavailable', async () => {
    const { call } = setup()
    expect(await call({ method: 'toString' })).toMatchObject({ reply: { output: { reason: 'unavailable' } } })
    expect(await call({ method: 'gibtEsNicht' })).toMatchObject({ reply: { output: { reason: 'unavailable' } } })
    const without = setup({ part: { reason: 'unknown-part' } })
    expect(await without.call()).toMatchObject({ reply: { output: { reason: 'unavailable' } } })
  })

  it('Name nicht im Manifest, nur für den Kern oder unbekannte Instanz: unavailable, ohne zu starten', async () => {
    const { call, activate } = setup({ offers: [] })
    expect(await call()).toMatchObject({ reply: { output: { reason: 'unavailable' } } })
    const core = setup({ offers: ['review-threads'] })
    expect(await core.call({ capability: 'review-threads', method: 'root' })).toMatchObject({
      reply: { output: { reason: 'unavailable' } }
    })
    expect(await call({ key: 'fremd' })).toMatchObject({ reply: { output: { reason: 'unavailable' } } })
    expect(activate).not.toHaveBeenCalled()
    expect(core.activate).not.toHaveBeenCalled()
  })

  it('scheitert der Start, ist das load-failed; abgeschaltet während des Aufrufs unavailable (Methode lief nicht)', async () => {
    const failed = setup({ ready: false })
    expect(await failed.call()).toEqual({ call: 7, reply: { reason: 'load-failed' } })
    const disposed = setup({ part: { reason: 'disposed' } })
    expect(await disposed.call()).toEqual({ call: 7, reply: { output: { reason: 'unavailable' } } })
  })
})
