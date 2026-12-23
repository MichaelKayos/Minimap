import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it } from 'vitest'
import { fakeApi } from '../../../api-module'
import type { FakeApi } from '../../../fake-api'
import { contract } from '@src/shared/contract'
import { factKey, type Fact } from '@src/shared/work-contexts/events'
import { useWorkContextEventsStore } from '@src/renderer/src/stores/work-context-events'
import { useWorkContextsStore } from '@src/renderer/src/stores/work-contexts'

const id = '7d444840-9dc0-41e8-a0e4-6c3b2b4b6f11'
const projectId = '0c1a5f2e-62d6-4f7b-9a26-0e0f7a6f5e11'
const context = (state: 'active' | 'paused' | 'completed', revision = 3) => ({
  id,
  projectId,
  title: 'Git-Leiste',
  revision,
  created: 1,
  updated: 1,
  state,
  entries: [],
  conflicts: []
})
const held: Fact = {
  key: factKey('s1', 'r1', 'test', 'a1'),
  kind: 'test',
  outcome: 'failed',
  subject: 'npm test',
  source: 'observed',
  at: 1,
  text: 'Tests · fehlgeschlagen · npm test',
  contextId: id,
  state: 'held',
  recorded: 1
}

let api: FakeApi
let facts: Fact[]
beforeEach(() => {
  api = fakeApi()
  setActivePinia(createPinia())
  facts = [held]
  api.answer(contract.workContextEvents.facts, () => ({ value: { facts, decisions: [] } }))
})

describe('Ereignisse eines Arbeitsstands im Fenster (Ticket 62)', () => {
  it('übernimmt Vorgemerktes beim Fortsetzen und zeigt den neuen Zustand', async () => {
    api.answer(contract.workContextEvents.settleHeld, ({ decision }) => {
      facts = [{ ...held, state: decision === 'take' ? 'applied' : 'discarded', revision: 4 }]
      return { value: context('active', 4) }
    })
    const store = useWorkContextEventsStore()
    await store.load(id)
    expect(store.facts[id]?.facts[0]?.state).toBe('held')
    expect(await store.settleHeld(id, 'take')).toBe(true)
    expect(api.workContextEvents.settleHeld).toHaveBeenCalledWith({ id, decision: 'take' })
    expect(useWorkContextsStore().current).toMatchObject({ state: 'active', revision: 4 })
    expect(store.facts[id]?.facts[0]?.state).toBe('applied')
  })

  it('zeigt den Grund, wenn der Bestand ablehnt, und liest neu', async () => {
    api.answer(contract.workContextEvents.answerClosing, () => ({ reason: 'not-found' }))
    const store = useWorkContextEventsStore()
    expect(await store.answerClosing(id, 'x', 'later')).toBe(false)
    expect(useWorkContextsStore().problem).toEqual({ reason: 'not-found' })
    expect(api.workContextEvents.facts).toHaveBeenCalledWith({ id })
  })

  it('liest nach einem neuen Fakt aus dem Hauptprozess nur bekannte Stände neu', async () => {
    const store = useWorkContextEventsStore()
    store.follow()
    await store.load(id)
    facts = [{ ...held, state: 'applied' }]
    api.emit('workContextEvents.changed', { id, at: 1 })
    await new Promise((resolve) => setTimeout(resolve, 0))
    expect(store.facts[id]?.facts[0]?.state).toBe('applied')
  })

  it('„Arbeitsstand aktualisieren“ fragt nur den Bestand, ohne nativen Auftrag', async () => {
    api.answer(contract.workContextEvents.refresh, () => ({ value: { added: 1 } }))
    const store = useWorkContextEventsStore()
    expect(await store.refresh(id)).toBe(true)
    expect(api.native.start).not.toHaveBeenCalled()
  })
})
