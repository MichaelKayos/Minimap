import { pullRequests } from '@src/shared/contract/pull-requests'
import { mount, flushPromises } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { describe, expect, it, vi } from 'vitest'
import type { PrSnapshot, PullRequest } from '@src/shared/pull-requests'
import PrFilters from '@src/renderer/src/components/pull-requests/PrFilters.vue'
import PrSchedule from '@src/renderer/src/components/pull-requests/PrSchedule.vue'
import PrList from '@src/renderer/src/components/pull-requests/PrList.vue'
import { usePullRequestsStore } from '@src/renderer/src/stores/pull-requests'
import PrIntegration from '@src/renderer/src/components/pull-requests/PrIntegration.vue'

import PullRequestQueue from '@src/renderer/src/components/workflow/PullRequestQueue.vue'
import { useViewStore } from '@src/renderer/src/stores/view'
import { fakeApi } from '@tests/unit/api-module'
const calls = { change: vi.fn() }

function item(id: string): PullRequest {
  return {
    id,
    title: id,
    description: '',
    assignees: [],
    stage: 'design',
    branch: id,
    base: 'main',
    worktree: null,
    contextId: null,
    platform: null,
    merged: false,
    closed: false,
    blockers: [],
    tickets: [],
    favorite: id !== 'b',
    notes: [],
    approval: null,
    local: true
  }
}
async function prepare() {
  const pinia = createPinia()
  setActivePinia(pinia)
  const store = usePullRequestsStore()
  const snapshot: PrSnapshot = {
    items: ['a', 'b', 'c'].map(item),
    revision: 1,
    login: null,
    syncedAt: null,
    invalid: 0
  }
  fakeApi().answer(pullRequests.list, () => ({ value: snapshot }))
  fakeApi().answer(pullRequests.change, (args) => calls.change(args))
  calls.change.mockReset().mockResolvedValue({ value: snapshot })
  await store.load()
  return { store, pinia }
}

describe('PR-Liste', () => {
  it('findet einen PR auch über die zweite zugewiesene Person', async () => {
    const { store, pinia } = await prepare()
    store.snapshot = {
      ...store.snapshot!,
      login: 'Alex',
      items: [{ ...item('Ziel'), assignees: ['Kim', 'Alex'] }, item('Andere')]
    }
    store.filter = 'mine'
    store.assignee = 'Alex'
    const wrapper = mount(PrList, { global: { plugins: [pinia] } })
    expect(wrapper.text()).toContain('Kim, Alex')
    expect(wrapper.text()).not.toContain('Andere')
  })

  it('zeigt die Teilauswahl und übernimmt neue Tickets erst nach erneuter Freigabe', async () => {
    const { store, pinia } = await prepare()
    const pr = {
      ...item('a'),
      contextId: 'work',
      worktree: '/csv',
      tickets: ['eins.md', 'zwei.md'],
      scheduledTickets: ['eins.md']
    }
    store.snapshot = { ...store.snapshot!, items: [pr] }
    const wrapper = mount(PrSchedule, { props: { pr }, global: { plugins: [pinia] } })
    const checkbox = wrapper.get<HTMLInputElement>('input')
    expect(checkbox.element.indeterminate).toBe(true)
    expect(wrapper.text()).toContain('1/2')
    calls.change.mockResolvedValueOnce({
      value: { ...store.snapshot, items: [{ ...pr, scheduledTickets: pr.tickets }] }
    })
    await checkbox.setValue(true)
    await flushPromises()
    expect(calls.change).toHaveBeenCalledWith(
      expect.objectContaining({ action: { kind: 'schedule', id: 'a', tickets: pr.tickets } })
    )
    expect(wrapper.text()).toContain('2/2')
    calls.change.mockResolvedValueOnce({ reason: 'stale' })
    await wrapper.get('details input').setValue(false)
    await flushPromises()
    expect(calls.change).toHaveBeenLastCalledWith(
      expect.objectContaining({ action: { kind: 'schedule', id: 'a', tickets: ['zwei.md'] } })
    )
    expect(wrapper.get('[role="alert"]').text()).toBeTruthy()
    await wrapper.setProps({ compact: true })
    expect(wrapper.find('details').exists()).toBe(false)
    wrapper.unmount()
  })
  it('zählt offene und blockierte PRs je Arbeitsstand unabhängig von Suchbegriff und Rang', async () => {
    const { store, pinia } = await prepare()
    store.snapshot = {
      ...store.snapshot!,
      items: [
        { ...item('a'), contextId: 'a' },
        { ...item('b'), contextId: 'a', blockers: ['#9'] },
        { ...item('c'), contextId: 'a', closed: true, blockers: ['#9'] },
        { ...item('d'), contextId: 'b' },
        item('e')
      ]
    }
    store.query = 'anderer Titel'
    const wrapper = mount(PrFilters, {
      props: {
        names: new Map([
          ['a', 'Export'],
          ['b', 'Import']
        ])
      },
      global: { plugins: [pinia] }
    })
    expect(wrapper.get('option[value="a"]').text()).toBe('Export · 2 Offen · 1 Blockiert')
    expect(wrapper.get('option[value="b"]').text()).toBe('Import · 1 Offen · 0 Blockiert')
    wrapper.unmount()
  })
  it('sendet bei gefiltertem Ziehen nur die geänderte Teilmenge mit der Revision', async () => {
    const { store, pinia } = await prepare()
    store.filter = 'favorites'
    const wrapper = mount(PrList, { global: { plugins: [pinia] } })
    const grips = wrapper.findAll('.grip')
    expect(grips.map((g) => g.text())).toEqual(['1', '3'])
    const transfer = new Map<string, string>()
    const dataTransfer = {
      setData: (k: string, v: string) => transfer.set(k, v),
      getData: (k: string) => transfer.get(k),
      get types() {
        return [...transfer.keys()]
      },
      setDragImage: vi.fn()
    }
    await grips[1]!.trigger('dragstart', { dataTransfer })
    const row = wrapper.get('.item')
    await row.trigger('dragover', { dataTransfer, clientY: -1 })
    await row.trigger('drop', { dataTransfer })
    expect(calls.change).toHaveBeenCalledWith({ revision: 1, action: { kind: 'rank', ids: ['c', 'a'] } })
    wrapper.unmount()
  })
  it('lässt bei einem Schreibkonflikt die Reihenfolge bestehen', async () => {
    const { store, pinia } = await prepare()
    calls.change.mockResolvedValue({ reason: 'conflict' })
    const wrapper = mount(PrList, { global: { plugins: [pinia] } })
    await wrapper.get('.grip').trigger('keydown', { altKey: true, key: 'ArrowDown' })
    await flushPromises()
    expect(store.problem).toBe('conflict')
    expect(store.items.map((p) => p.id)).toEqual(['a', 'b', 'c'])
    wrapper.unmount()
  })
  it('verschiebt im Board mit der Tastatur nur PRs derselben Stufe', async () => {
    const { store, pinia } = await prepare()
    store.grouped = true
    const before = store.snapshot!
    const second = { ...before.items[1]!, stage: 'in-development' as const }
    const first = before.items[0]!,
      last = before.items[2]!
    store.snapshot = { ...before, items: [first, second, last] }
    calls.change.mockResolvedValue({ value: { ...before, items: [last, second, first], revision: 2 } })
    const wrapper = mount(PrList, { global: { plugins: [pinia] } })
    await wrapper.get('#pr-rank-c').trigger('keydown', { altKey: true, key: 'ArrowUp' })
    await flushPromises()
    expect(calls.change).toHaveBeenCalledWith({ revision: 1, action: { kind: 'rank', ids: ['c', 'a'] } })
    expect(wrapper.get('#pr-rank-c').text()).toBe('1')
    expect(wrapper.get('#pr-rank-b').text()).toBe('2')
    expect(wrapper.get('#pr-rank-a').text()).toBe('3')
    wrapper.unmount()
  })
  it('zeigt abgeschlossene PRs ohne beweglichen Griff und schützt die Textsortierung', async () => {
    const { store, pinia } = await prepare()
    const before = store.snapshot!
    store.snapshot = { ...before, items: [...before.items, { ...item('d'), closed: true }] }
    store.includeClosed = true
    const wrapper = mount(PrList, { global: { plugins: [pinia] } })
    expect(wrapper.findAll('.item')).toHaveLength(4)
    expect(wrapper.findAll('button.grip')).toHaveLength(3)
    await wrapper.get('select[aria-label="Sortierung"]').setValue('name')
    expect(wrapper.findAll('button.grip')).toHaveLength(0)
    expect(calls.change).not.toHaveBeenCalled()
    wrapper.unmount()
  })
  it('zählt nur offene Prüffälle und führt unabhängig von der Ticketprüfung zur gefilterten PR-Liste', async () => {
    const { store, pinia } = await prepare()
    const first = { ...item('a'), stage: 'in-review' as const }
    const snapshot = { ...store.snapshot!, items: [first, { ...first, id: 'b', closed: true }, item('c')] }
    fakeApi().answer(pullRequests.list, () => ({ value: snapshot }))
    store.query = 'anderer Titel'
    store.includeClosed = true
    const wrapper = mount(PullRequestQueue, { global: { plugins: [pinia] } })
    await flushPromises()
    expect(wrapper.text()).toContain('Review (1)')
    await wrapper.get('button').trigger('click')
    await flushPromises()
    expect(useViewStore().view.kind).toBe('pullRequests')
    expect(store.filter).toBe('review')
    expect(store.query).toBe('')
    expect(store.includeClosed).toBe(false)
    expect(calls.change).not.toHaveBeenCalled()
    wrapper.unmount()
  })
  it('veröffentlicht erst nach getrennter Bestätigung mit geprüftem Repository', async () => {
    const { store, pinia } = await prepare()
    store.inspection = {
      head: 'abc',
      base: 'def',
      dirty: false,
      diff: '',
      checks: [],
      comments: [],
      commits: [],
      login: 'luis',
      repository: 'example/repo'
    }
    const wrapper = mount(PrIntegration, { props: { pr: item('a') }, global: { plugins: [pinia] } })
    await wrapper
      .findAll('button')
      .find((button) => button.text() === 'Als Draft veröffentlichen')!
      .trigger('click')
    expect(wrapper.text()).toContain('example/repo')
    expect(calls.change).not.toHaveBeenCalled()
    await wrapper.get('.primary').trigger('click')
    expect(calls.change).toHaveBeenCalledWith({
      revision: 1,
      action: expect.objectContaining({
        kind: 'publish',
        id: 'a',
        head: 'abc',
        base: 'def',
        login: 'luis',
        repository: 'example/repo'
      })
    })
    wrapper.unmount()
  })
})
