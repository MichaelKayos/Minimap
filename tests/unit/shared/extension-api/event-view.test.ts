import { describe, expect, it, vi } from 'vitest'
import { eventIdOf } from '@src/shared/brands'
import { contract } from '@src/shared/contract'
import { createApi } from '@src/shared/contract/client'
import { eventView } from '@src/shared/extension-api/event-view'
import { createFakeTransport } from '@tests/support/fake-transport'

const name = 'workflow.run-waiting'
const waiting = (n: number, environment?: string, run = 'ok') => ({
  name,
  at: 1,
  id: eventIdOf('b', n),
  payload: { environment, run, for: 'human', extra: 'intern' }
})
const cursor = eventIdOf('b', 1)

function example() {
  const fake = createFakeTransport()
  fake.answer(contract.events.subscribe, () => ({ refused: [] }))
  let granted = true
  const view = eventView(createApi(fake.transport).events, name, '/a', (event) => granted && event.payload.run === 'ok')
  return {
    fake,
    view,
    revoke: () => {
      granted = false
    }
  }
}

describe('Lesesicht für Anzeigen', () => {
  it('liefert live und aus dem Journal ausschließlich erlaubte Verweise mit gesicherter Umgebung', async () => {
    const { fake, view, revoke } = example()
    const received = vi.fn()
    const stop = view.on(received)
    expect(Object.keys(view)).toEqual(['on', 'since'])
    expect(Reflect.set(view, 'intercept', vi.fn())).toBe(false)
    const entries = [waiting(2), waiting(3, '/b'), waiting(4, '/a', 'fremd'), waiting(5, '/a')]
    for (const event of entries) fake.emitChannel(name, event)
    const expected = { id: 'b:5', at: 1, name, payload: { environment: '/a', run: 'ok', for: 'human' } }
    expect(received.mock.calls).toEqual([[expected]])
    fake.answerChannel('events.since', () => ({ events: entries, more: false }))
    expect(await view.since(cursor)).toEqual({ events: [expected] })
    revoke()
    fake.emitChannel(name, waiting(6, '/a'))
    expect(received).toHaveBeenCalledOnce()
    expect(await view.since(cursor)).toEqual({ events: [] })
    stop()
  })

  it('verwirft nach Entzug auch eine frühere Seite und meldet eine Lücke unverändert', async () => {
    const { fake, view, revoke } = example()
    let page = 0
    fake.answerChannel('events.since', () => {
      if (++page === 1) return { events: [waiting(2, '/a')], more: true }
      revoke()
      return { events: [waiting(3, '/a')], more: false }
    })
    expect(await view.since(cursor)).toEqual({ events: [] })
    fake.answerChannel('events.since', () => ({ reason: 'expired' }))
    expect(await view.since(cursor)).toEqual({ reason: 'expired' })
  })
})
