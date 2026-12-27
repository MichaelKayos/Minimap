/**
 * Das Abo der Kostenseiten (kosten/06): anmelden beim Erscheinen, dann Stand und Ereignisse,
 * nur neuere Stände; abmelden beim Verlassen. „CSV exportieren“ meldet das Ergebnis ruhig.
 */
import { flushPromises } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { contract } from '@src/shared/contract'
import { useCostsStore } from '@src/renderer/src/stores/costs'
import { emptyCostData } from '@tests/fakes/cost-data'
import { teamFolderData } from '@tests/fakes/cost-folder'
import { fakeApi } from '../../../api-module'

let api: ReturnType<typeof fakeApi>

beforeEach(() => {
  setActivePinia(createPinia())
  api = fakeApi()
  api.answer(contract.costs.watch, () => undefined)
  api.answer(contract.costs.snapshot, () => emptyCostData({ revision: 2, root: 'docs' }))
})

describe('Stand der Kostenseiten (kosten/06)', () => {
  it('meldet sich vor der ersten Frage an und folgt nur neueren Ständen', async () => {
    const store = useCostsStore()
    store.open()
    store.open()
    await flushPromises()
    expect(api.costs.watch).toHaveBeenCalledTimes(1)
    expect(store.data?.root).toBe('docs')
    api.emit('costs.changed', emptyCostData({ revision: 1, root: 'alt' }))
    expect(store.data?.root).toBe('docs')
    api.emit('costs.changed', emptyCostData({ revision: 3, root: 'neu' }))
    expect(store.data?.root).toBe('neu')
  })

  it('meldet sich beim Verlassen ab; danach kommt nichts mehr an', async () => {
    const store = useCostsStore()
    const before = api.listeners('costs.changed')
    store.open()
    await flushPromises()
    expect(api.listeners('costs.changed')).toBe(before + 1)
    store.close()
    expect(api.costs.unwatch).toHaveBeenCalledTimes(1)
    expect(api.listeners('costs.changed')).toBe(before)
    api.emit('costs.changed', emptyCostData({ revision: 9, root: 'spät' }))
    expect(store.data?.root).toBe('docs')
  })

  it('zeigt einen Fehler beim Lesen und versucht es auf Wunsch erneut', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined)
    api.answer(contract.costs.snapshot, () => {
      throw new Error('kaputt')
    })
    const store = useCostsStore()
    store.open()
    await flushPromises()
    expect(store.failed).toBe(true)
    api.answer(contract.costs.snapshot, () => emptyCostData({ revision: 4 }))
    store.retry()
    await flushPromises()
    expect(store.failed).toBe(false)
    expect(store.data?.revision).toBe(4)
  })

  it('schickt den Text an den Speichern-Dialog und meldet gespeichert oder gescheitert, Abbrechen nicht', async () => {
    const store = useCostsStore()
    api.answer(contract.costs.exportCsv, () => ({ kind: 'saved' }))
    await store.exportCsv('kosten-2026-12-19.csv', 'a,b\r\n')
    expect(api.costs.exportCsv).toHaveBeenCalledWith({ suggestedName: 'kosten-2026-12-19.csv', text: 'a,b\r\n' })
    expect(store.exportNotice).toEqual({ kind: 'saved' })
    api.answer(contract.costs.exportCsv, () => ({ kind: 'cancelled' }))
    await store.exportCsv('kosten.csv', '')
    expect(store.exportNotice).toBeUndefined()
    api.answer(contract.costs.exportCsv, () => ({ kind: 'failed', reason: 'denied' }))
    await store.exportCsv('kosten.csv', '')
    expect(store.exportNotice).toEqual({ kind: 'failed', reason: 'denied' })
    expect(store.exporting).toBe(false)
  })

  it('zeigt mit Momentaufnahmen anderer wahlweise nur die eigenen oder alle Sessions (kosten/09)', async () => {
    api.answer(contract.costs.snapshot, () => ({ ...teamFolderData(), revision: 5 }))
    const store = useCostsStore()
    store.open()
    await flushPromises()
    expect(store.hasTeam).toBe(true)
    expect(store.people).toBe('me')
    expect(store.data?.sessions).toHaveLength(4)
    expect(store.machines).toBe(0)
    store.people = 'team'
    expect(store.data?.sessions).toHaveLength(5)
    expect(store.context?.data.sessions).toHaveLength(5)
    expect(store.machines).toBe(2)
    api.emit('costs.changed', emptyCostData({ revision: 6 }))
    expect(store.hasTeam).toBe(false)
    expect(store.data?.sessions).toHaveLength(0)
  })

  it('speichert für das Team nur auf Aufruf und meldet das Ergebnis ruhig (kosten/09)', async () => {
    const store = useCostsStore()
    store.open()
    await flushPromises()
    expect(api.costs.saveTeamSnapshot).not.toHaveBeenCalled()
    api.answer(contract.costs.saveTeamSnapshot, () => ({ kind: 'saved', file: '.minimap/usage/rechner.json' }))
    await store.saveTeam()
    expect(api.costs.saveTeamSnapshot).toHaveBeenCalledTimes(1)
    expect(store.teamNotice).toEqual({ kind: 'saved', file: '.minimap/usage/rechner.json' })
    vi.spyOn(console, 'error').mockImplementation(() => undefined)
    api.answer(contract.costs.saveTeamSnapshot, () => {
      throw new Error('kaputt')
    })
    await store.saveTeam()
    expect(store.teamNotice).toEqual({ kind: 'failed', reason: 'unknown' })
    expect(store.sharing).toBe(false)
    store.close()
    expect(store.teamNotice).toBeUndefined()
  })

  it('liest beim Öffnen die Bezeichnung und ändert sie; ein Grund des Hauptprozesses kommt zurück (kosten/09)', async () => {
    api.answer(contract.costs.machineLabel, () => ({ label: 'Luis-MacBook' }))
    const store = useCostsStore()
    store.open()
    await flushPromises()
    expect(store.machineLabel).toBe('Luis-MacBook')
    api.answer(contract.costs.renameMachine, ({ label }) => ({ kind: 'saved', label: label.trim() }))
    expect(await store.renameMachine(' Büro ')).toBe('saved')
    expect(store.machineLabel).toBe('Büro')
    api.answer(contract.costs.renameMachine, () => ({ kind: 'failed', reason: 'io' }))
    expect(await store.renameMachine('Anders')).toBe('io')
    expect(store.machineLabel).toBe('Büro')
  })
})
