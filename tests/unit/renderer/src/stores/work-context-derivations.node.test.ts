import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { fakeApi } from '../../../api-module'
import type { FakeApi } from '../../../fake-api'
import { contract } from '@src/shared/contract'
import type { DerivationView } from '@src/shared/work-contexts/derivations'
import { useWorkContextDerivationsStore } from '@src/renderer/src/stores/work-context-derivations'

const a = '7d444840-9dc0-41e8-a0e4-6c3b2b4b6f11'
const b = '7d444840-9dc0-41e8-a0e4-6c3b2b4b6f12'
const redacted: DerivationView = {
  id: b,
  contextId: a,
  kind: 'redacted',
  text: 'Geprüft',
  digest: '0123456789abcdef',
  created: 1,
  status: { state: 'current', stale: false }
}

let api: FakeApi
beforeEach(() => {
  api = fakeApi()
  setActivePinia(createPinia())
})

describe('Ableitungen im Fenster (Ticket 64)', () => {
  it('erstellt einen Überblick zum Lesen und ersetzt mit Neu erstellen die alte Ableitung', async () => {
    api.answer(contract.workContextDerivations.list, () => ({ value: [] }))
    api.answer(contract.workContextDerivations.overview, () => ({ value: redacted }))
    const store = useWorkContextDerivationsStore()
    expect(await store.overview(a)).toBe(true)
    expect(api.workContextDerivations.overview).toHaveBeenLastCalledWith({ id: a, purpose: 'read' })
    await store.overview(a, b)
    expect(api.workContextDerivations.overview).toHaveBeenLastCalledWith({ id: a, purpose: 'read', replace: b })
  })

  it('gibt genau den gezeigten Text mit seiner Prüfsumme frei', async () => {
    api.answer(contract.workContextDerivations.list, () => ({ value: [redacted] }))
    api.answer(contract.workContextDerivations.release, () => ({ reason: 'stale' }))
    const store = useWorkContextDerivationsStore()
    await store.load(a)
    expect(await store.release(a, redacted)).toBe(false)
    expect(api.workContextDerivations.release).toHaveBeenCalledWith({
      id: a,
      derivationId: b,
      digest: '0123456789abcdef'
    })
    expect(store.problem).toEqual({ reason: 'stale' })
  })

  it('liest nach geänderten Rechten, Fassungen und Zuständen des geöffneten Stands neu', async () => {
    api.answer(contract.workContextDerivations.list, () => ({ value: [] }))
    const store = useWorkContextDerivationsStore()
    store.follow()
    await store.load(a)
    const reads = () => vi.mocked(api.workContextDerivations.list).mock.calls.length
    const before = reads()
    api.emit('workContexts.accessChanged', { id: b, at: 1 })
    api.emit('workContexts.accessChanged', { id: a, at: 1 })
    api.emit('workContexts.changed', { id: a, revision: 2 })
    api.emit('workContexts.structureChanged', { id: a, at: 1 })
    api.emit('workContexts.lifecycleChanged', { id: a, at: 1 })
    await vi.waitFor(() => expect(reads()).toBe(before + 4))
  })
})
