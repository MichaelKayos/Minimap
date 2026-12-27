/** Die Liste der Work Items im Fenster (azure-devops/05): wann sie neu liest und was sie sich merkt. */
import { flushPromises } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { effectScope } from 'vue'
import { beforeEach, describe, expect, it } from 'vitest'
import { useAzureBacklogListStore } from '@src/renderer/src/stores/azure-backlog-list'
import type { BacklogItem } from '@src/shared/azure-devops/backlog'
import type { TeamsState } from '@src/shared/azure-devops/teams'
import { azureDevOps } from '@src/shared/contract/azure-devops'
import { useFakeApi } from '@tests/unit/api-module'
import { createFakeApi } from '@tests/unit/fake-api'

const nord = { organization: 'nordlicht', project: 'Nordlicht App' }
const item = (id: number, parent?: number): BacklogItem => ({ id, edited: false, ...(parent && { parent }) })
const pairs = (count: number) => Array.from({ length: count }, (_, at) => item(at + 1, at % 2 ? at : undefined))

beforeEach(() => setActivePinia(createPinia()))

function setUp(first: BacklogItem[] = [item(1), item(2, 1)]) {
  const api = useFakeApi(createFakeApi())
  const service: { items: BacklogItem[]; teams: TeamsState } = { items: first, teams: { teams: [] } }
  api.answer(azureDevOps.items, () => service.items)
  api.answer(azureDevOps.teams, () => service.teams)
  return { api, service, store: useAzureBacklogListStore() }
}

const id = '7f0c1a52-93a5-4c7e-8d5e-0b8f7a1c2d3e'
const team = { id, name: 'Portal', scope: { areas: [{ path: 'Nord', children: true }], iteration: '' } }
const inNord = (one: BacklogItem): BacklogItem => ({ ...one, area: 'Nord', iteration: 'Nord' })

describe('Gewähltes Team (azure-devops/14)', () => {
  it('wechselt die Liste ohne neues Lesen, merkt die Wahl und bleibt beim Zurücksetzen der Filter', async () => {
    const { api, service, store } = setUp([item(1), inNord(item(2))])
    service.teams = { teams: [team] }
    await store.refresh()
    const choosing = store.chooseTeam(id)
    expect(store.rows.map((row) => row.item.id)).toEqual([2])
    expect(store.filtering).toBe(false)
    await choosing
    store.resetFilter()
    expect(store.team).toEqual(team)
    expect(api.azureDevOps.chooseTeam).toHaveBeenCalledWith({ team: id })
    expect(api.azureDevOps.items).toHaveBeenCalledOnce()
    await store.chooseTeam(undefined)
    expect(api.azureDevOps.chooseTeam).toHaveBeenLastCalledWith({})
    expect(store.rows).toHaveLength(2)
  })

  it('gibt es das Team nicht mehr oder ist sein Backlog nicht lesbar, gelten alle', async () => {
    const { service, store } = setUp()
    service.teams = { teams: [{ id, name: 'Portal' }], chosen: id }
    await store.refresh()
    expect(store.team).toBeUndefined()
    expect(store.rows).toHaveLength(2)
    service.teams = { teams: [], chosen: id }
    await store.refresh()
    expect(store.rows).toHaveLength(2)
  })

  it('eine Liste, die noch gelesen wird, überschreibt die neue Wahl nicht', async () => {
    const { api, service, store } = setUp([item(1), inNord(item(2))])
    service.teams = { teams: [team] }
    await store.refresh()
    let late!: (state: TeamsState) => void
    api.answer(azureDevOps.teams, () => new Promise((done) => (late = done)))
    const reading = store.refresh()
    const choosing = store.chooseTeam(id)
    api.answer(azureDevOps.teams, () => ({ teams: [team], chosen: id }))
    late({ teams: [team] })
    await reading
    await choosing
    expect(store.team).toEqual(team)
  })
})

describe('Liste der Work Items', () => {
  it('liest nach einem Abruf und nach jeder Änderung der Dateien neu, nicht bei jedem Schritt; mit der Seite endet das', async () => {
    const { api, service, store } = setUp()
    const page = effectScope()
    page.run(() => store.follow(() => void store.refresh()))
    expect(api.azureDevOps.watch).toHaveBeenCalledOnce()
    api.emit('azureDevOps.backlogChanged', { items: 0, edited: 0, running: { done: 1, total: 3 } })
    await flushPromises()
    expect(api.azureDevOps.items).not.toHaveBeenCalled()
    service.items = [item(3)]
    api.emit('azureDevOps.backlogChanged', { items: 1, edited: 0 })
    await flushPromises()
    expect(store.rows.map((row) => row.item.id)).toEqual([3])
    page.stop()
    expect(api.azureDevOps.unwatch).toHaveBeenCalledOnce()
    api.emit('azureDevOps.backlogChanged', { items: 1, edited: 0 })
    expect(api.azureDevOps.items).toHaveBeenCalledOnce()
  })

  it('eine Antwort zur vorigen Verbindung zählt nicht mehr', async () => {
    const { api, store } = setUp()
    let late!: (items: BacklogItem[]) => void
    api.answer(azureDevOps.items, () => new Promise((done) => (late = done)))
    const reading = store.refresh()
    api.answer(azureDevOps.items, () => [item(9)])
    store.show(nord)
    expect(store.items).toBeUndefined()
    await store.refresh()
    late([item(1)])
    await reading
    expect(store.items).toEqual([item(9)])
  })

  it('merkt sich Filter und Zugeklapptes je Verbindung; eine andere beginnt neu, ohne eine ist sie leer', async () => {
    const { store } = setUp()
    store.show(nord)
    await store.refresh()
    store.setOpen([1], false)
    store.filter.type = 'Bug'
    store.show({ ...nord })
    store.show({ organization: 'Nordlicht', project: 'nordlicht app' })
    expect(store.filter.type).toBe('Bug')
    expect([...store.closed]).toEqual([1])
    store.show({ ...nord, project: 'Anderes' })
    await store.refresh()
    expect(store.filter.type).toBe('')
    expect(store.closed.size).toBe(0)
    store.show(undefined)
    expect(store.items).toBeUndefined()
  })

  it.each([
    [200, 0],
    [201, 100]
  ])('mit %i Work Items beginnt sie mit %i zugeklappten; „Alle aufklappen“ öffnet sie', async (count, closed) => {
    const { store } = setUp(pairs(count))
    await store.refresh()
    expect(store.closed.size).toBe(closed)
    if (!closed) store.toggleAll()
    expect(store.closed.size).toBe(100)
    store.toggleAll()
    expect(store.rows).toHaveLength(count)
  })
})
