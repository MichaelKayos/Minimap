// Ticket 04: Der Store der Custom-Fragen folgt interactions.changed, gibt jeder Aktion genau eine eventId
// und lässt einen gescheiterten Abruf ohne Folgen für den Stand.
import { createPinia, setActivePinia } from 'pinia'
import { effectScope } from 'vue'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { useInteractionsStore } from '@src/renderer/src/stores/interactions'
import { interactions } from '@src/shared/contract/interactions'
import type { FrameItem } from '@src/shared/interactions/frame'
import { fakeApi } from '../../../api-module'
import type { FakeApi } from '../../../fake-api'
import { sid } from '@tests/fakes/session-id'

const item: FrameItem = {
  interactionId: 'i1',
  version: 1,
  sessionId: sid('s1'),
  state: 'pending',
  draft: 'top',
  question: {
    id: 'layout',
    options: [
      { id: 'side', label: 'Seitenleiste' },
      { id: 'top', label: 'Kopfleiste' }
    ]
  }
}

let api: FakeApi
beforeEach(() => {
  api = fakeApi()
  setActivePinia(createPinia())
})

const flush = () => new Promise((done) => setTimeout(done, 0))

describe('Store der Custom-Fragen', () => {
  it('liest beim Folgen und bei jedem interactions.changed neu, bis der Scope endet', async () => {
    let answers = [item]
    api.answer(interactions.items, () => answers)
    const store = useInteractionsStore()
    const scope = effectScope()
    scope.run(() => {
      store.follow()
      store.follow()
    })
    await flush()
    expect(store.items).toEqual([item])
    expect(store.open).toBe(1)
    expect(api.interactions.items).toHaveBeenCalledTimes(1)
    answers = []
    api.emitEvent('interactions.changed', {})
    await flush()
    expect(store.items).toEqual([])
    scope.stop()
    api.emitEvent('interactions.changed', {})
    await flush()
    expect(api.interactions.items).toHaveBeenCalledTimes(2)
  })

  it('zählt nur Fragen, die auf den Nutzer warten, nicht gespeicherte oder abgelaufene Antworten', () => {
    const store = useInteractionsStore()
    store.items = [
      item,
      {
        ...item,
        interactionId: 'i2',
        state: 'answered',
        sent: { kind: 'answer', optionId: 'top', delivery: 'stored' }
      },
      { ...item, interactionId: 'i3', sent: { kind: 'custom_answer', text: 'Beides', delivery: 'stored' } },
      { ...item, interactionId: 'i4', state: 'expired' }
    ]
    expect(store.open).toBe(1)
  })

  it('behält den letzten Stand, wenn der Abruf scheitert, und meldet den Fehler', async () => {
    const errors = vi.spyOn(console, 'error').mockImplementation(() => undefined)
    api.answer(interactions.items, () => Promise.reject(new Error('weg')))
    const store = useInteractionsStore()
    store.items = [item]
    store.follow()
    await flush()
    expect(store.items).toEqual([item])
    expect(errors).toHaveBeenCalledWith('Entscheidungen lesen:', expect.any(Error))
    errors.mockRestore()
  })

  it('behält die Art eines gescheiterten Versands statt eines festen „failed“', async () => {
    api.answer(interactions.send, () => Promise.reject(new Error('weg')))
    const store = useInteractionsStore()
    expect(await store.act(item, 'send')).toBe(false)
    expect(store.problems['i1']).toMatchObject({ kind: 'unexpected' })
  })

  it('öffnet und schließt den Gast über den Store; ein Fehler kommt mit seiner Art', async () => {
    api.answer(interactions.open, () => Promise.reject(new Error('weg')))
    const store = useInteractionsStore()
    expect(await store.openGuest('i1')).toMatchObject({ kind: 'unexpected' })
    store.closeGuest('i1')
    expect(api.interactions.close).toHaveBeenCalledWith({ interactionId: 'i1' })
  })

  it('nimmt für den nächsten Versuch derselben Aktion dieselbe eventId, nach Erfolg eine neue', async () => {
    let fail = true
    api.answer(interactions.send, () => (fail ? { reason: 'unavailable' } : { ...item, state: 'answered' }))
    const store = useInteractionsStore()
    expect(await store.act(item, 'send')).toBe(false)
    expect(store.problems).toEqual({ i1: 'unavailable' })
    fail = false
    expect(await store.act(item, 'send')).toBe(true)
    expect(store.problems).toEqual({})
    await store.act(item, 'decline')
    const ids = api.interactions.send.mock.calls.map(([input]) => input.eventId)
    expect(ids[0]).toBe(ids[1])
    expect(ids[2]).not.toBe(ids[1])
  })

  it('hält jede Frage für sich gesperrt, solange ihre Aktion läuft, auch wenn eine andere vorher endet', async () => {
    const other: FrameItem = { ...item, interactionId: 'i2' }
    const replies = new Map<string, (value: FrameItem) => void>()
    api.answer(interactions.send, (input) => new Promise<FrameItem>((done) => replies.set(input.interactionId, done)))
    const store = useInteractionsStore()
    const first = store.act(item, 'send')
    const second = store.act(other, 'send')
    expect(store.isSending('i1')).toBe(true)
    expect(store.isSending('i2')).toBe(true)
    replies.get('i1')!({ ...item, state: 'answered' })
    expect(await first).toBe(true)
    expect(store.isSending('i1')).toBe(false)
    expect(store.isSending('i2')).toBe(true)
    expect(await store.act(other, 'send')).toBe(false)
    expect(api.interactions.send).toHaveBeenCalledTimes(2)
    replies.get('i2')!({ ...other, state: 'answered' })
    expect(await second).toBe(true)
    expect(store.isSending('i2')).toBe(false)
  })

  it('nimmt für eine geänderte eigene Antwort eine neue eventId', async () => {
    api.answer(interactions.send, () => ({ reason: 'unavailable' }))
    const store = useInteractionsStore()
    await store.act(item, 'own', 'Beides')
    await store.act(item, 'own', 'Keins')
    await store.act(item, 'own', 'Keins')
    const ids = api.interactions.send.mock.calls.map(([input]) => input.eventId)
    expect(ids[1]).not.toBe(ids[0])
    expect(ids[2]).toBe(ids[1])
  })

  it('sendet die gezeigte Auswahl mit; eine andere Auswahl bekommt eine neue eventId', async () => {
    api.answer(interactions.send, () => ({ reason: 'unavailable' }))
    const store = useInteractionsStore()
    await store.act(item, 'send')
    await store.act({ ...item, draft: 'side' }, 'send')
    const calls = api.interactions.send.mock.calls.map(([input]) => input)
    expect(calls.map((input) => input.optionId)).toEqual(['top', 'side'])
    expect(calls[1]?.eventId).not.toBe(calls[0]?.eventId)
  })

  it('liest nach „conflict“ neu, damit der Rahmen die aktuelle Auswahl zeigt', async () => {
    api.answer(interactions.send, () => ({ reason: 'conflict', path: '/optionId' }))
    api.answer(interactions.items, () => [{ ...item, draft: 'side' }])
    const store = useInteractionsStore()
    store.items = [item]
    expect(await store.act(item, 'send')).toBe(false)
    await flush()
    expect(store.problems).toEqual({ i1: 'conflict' })
    expect(store.items[0]?.draft).toBe('side')
  })

  it('bestätigt die vorgeschlagene Folgeaktion einmal, mit derselben eventId im nächsten Versuch', async () => {
    let fail = true
    const proposed: FrameItem = { ...item, proposal: { action: 'merge', data: { branch: 'main' } } }
    api.answer(interactions.confirmRequest, () => (fail ? { reason: 'unavailable' } : { ...item }))
    const store = useInteractionsStore()
    store.items = [proposed]
    expect(await store.confirm(proposed)).toBe(false)
    fail = false
    expect(await store.confirm(proposed)).toBe(true)
    const calls = api.interactions.confirmRequest.mock.calls.map(([input]) => input)
    expect(calls[0]).toMatchObject({ interactionId: 'i1', version: 1, action: 'merge', data: { branch: 'main' } })
    expect(calls[1]?.eventId).toBe(calls[0]?.eventId)
    expect(store.items[0]?.proposal).toBeUndefined()
  })

  it('bestätigt andere Daten unter derselben Aktion mit einer neuen eventId', async () => {
    api.answer(interactions.confirmRequest, () => ({ reason: 'unavailable' }))
    const store = useInteractionsStore()
    await store.confirm({ ...item, proposal: { action: 'merge', data: { branch: 'main' } } })
    await store.confirm({ ...item, proposal: { action: 'merge', data: { branch: 'dev' } } })
    const calls = api.interactions.confirmRequest.mock.calls.map(([input]) => input)
    expect(calls.map((call) => call?.data)).toEqual([{ branch: 'main' }, { branch: 'dev' }])
    expect(calls[1]?.eventId).not.toBe(calls[0]?.eventId)
  })

  it('liest nach „abgelaufen“ neu, damit die Frage ihren Zustand zeigt', async () => {
    api.answer(interactions.send, () => ({ reason: 'expired' }))
    api.answer(interactions.items, () => [{ ...item, state: 'expired' }])
    const store = useInteractionsStore()
    store.items = [item]
    expect(await store.act(item, 'send')).toBe(false)
    await flush()
    expect(store.problems).toEqual({ i1: 'expired' })
    expect(store.items[0]?.state).toBe('expired')
  })

  it('vergisst den Grund einer Frage auf Wunsch', async () => {
    api.answer(interactions.send, () => ({ reason: 'unauthorized' }))
    const store = useInteractionsStore()
    await store.act(item, 'send')
    expect(store.problems).toEqual({ i1: 'unauthorized' })
    store.forget('i1')
    expect(store.problems).toEqual({})
  })
})
