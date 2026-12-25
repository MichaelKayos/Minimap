/** „Fastlane“ an einem Pull Request (workflows/87): der Schalter der Übersicht und das Wort in den Listen. */
import { flushPromises, mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { describe, expect, it, vi } from 'vitest'
import PrHeading from '@src/renderer/src/components/pull-requests/PrHeading.vue'
import PrList from '@src/renderer/src/components/pull-requests/PrList.vue'
import PrOverview from '@src/renderer/src/components/pull-requests/PrOverview.vue'
import SidebarPullRequests from '@src/renderer/src/components/pull-requests/SidebarPullRequests.vue'
import { usePullRequestsStore } from '@src/renderer/src/stores/pull-requests'
import { pullRequests } from '@src/shared/contract/pull-requests'
import type { PrAction, PrResult, PrSnapshot, PullRequest } from '@src/shared/pull-requests'
import { fakeApi } from '@tests/unit/api-module'

function item(labels: string[], fields: Partial<PullRequest> = {}): PullRequest {
  return {
    id: 'csv',
    title: 'CSV',
    description: '',
    stage: 'design',
    branch: 'csv',
    base: 'main',
    assignees: [],
    contextId: null,
    worktree: null,
    merged: false,
    closed: false,
    local: true,
    platform: {
      kind: 'github',
      repository: 'org/demo',
      number: 12,
      url: 'https://github.com/org/demo/pull/12',
      head: 'abc',
      labels,
      draft: true,
      author: 'Ada'
    },
    tickets: [],
    notes: [],
    blockers: [],
    favorite: true,
    approval: null,
    ...fields
  }
}
const lane = {
  repository: 'org/demo',
  number: 12,
  url: '',
  head: 'abc',
  labels: ['fastlane'],
  draft: true,
  author: 'Ada'
}
const snapshotOf = (pr: PullRequest): PrSnapshot => ({
  items: [pr],
  revision: 4,
  syncedAt: null,
  invalid: 0,
  login: 'Ada'
})

async function prepare(pr: PullRequest) {
  setActivePinia(createPinia())
  const api = fakeApi()
  const change = vi.fn<(action: PrAction) => PrResult<PrSnapshot>>()
  api.answer(pullRequests.list, () => ({ value: snapshotOf(pr) }))
  api.answer(pullRequests.change, ({ action }) => change(action))
  api.answer(pullRequests.claim, () => ({ value: null }))
  const store = usePullRequestsStore()
  await store.load()
  return { store, change }
}

async function overview(pr: PullRequest) {
  const { store, change } = await prepare(pr)
  const view = mount({
    components: { PrHeading, PrOverview },
    setup: () => ({ store }),
    template: '<PrHeading :listing="false" /><PrOverview v-for="pr in store.items" :key="pr.id" :pr="pr" />'
  })
  await flushPromises()
  return { change, view, toggle: () => view.find('[role="switch"]') }
}

describe('Fastlane in der Übersicht', () => {
  it.each([
    ['setzt', [], true],
    ['hebt auf', ['fastlane'], false]
  ])('%s das Label und zeigt danach den neuen Stand', async (_name, labels, on) => {
    const { change, toggle, view } = await overview(item(labels))
    change.mockReturnValue({ value: snapshotOf(item(on ? ['fastlane'] : [])) })
    expect(toggle().text()).toContain('Fastlane')
    expect(toggle().attributes('aria-checked')).toBe(String(!on))
    await toggle().trigger('click')
    await flushPromises()
    expect(change).toHaveBeenCalledWith({ kind: 'fastlane', id: 'csv', on })
    expect(toggle().attributes('aria-checked')).toBe(String(on))
    view.unmount()
  })

  it.each([
    ['offline', 'Plattform nicht erreichbar.'],
    ['signed-out', 'Nicht angemeldet.'],
    ['rate-limit', 'Anfragegrenze von GitHub erreicht.']
  ] as const)('nennt den Grund, wenn es nicht geht: %s', async (reason, text) => {
    const { change, toggle, view } = await overview(item([]))
    change.mockReturnValue({ reason })
    await toggle().trigger('click')
    await flushPromises()
    expect(view.text()).toContain(text)
    expect(toggle().attributes('aria-checked')).toBe('false')
    view.unmount()
  })

  it.each([
    ['ohne Plattform', { platform: null }],
    ['bei Azure DevOps', { platform: { ...lane, kind: 'azure-devops' as const } }],
    ['geschlossen', { closed: true }]
  ])('fehlt %s', async (_name, fields) => {
    const { toggle, view } = await overview(item(['fastlane'], fields))
    expect(toggle().exists()).toBe(false)
    view.unmount()
  })
})

describe.each([
  ['Liste', PrList],
  ['Seitenleiste', SidebarPullRequests]
])('Fastlane als Wort: %s', (_name, component) => {
  it.each([
    [['fastlane'], true],
    [['ui'], false]
  ])('bei den Labels %j: %s', async (labels, shown) => {
    await prepare(item(labels))
    const view = mount(component)
    await flushPromises()
    expect(view.text()).toContain('CSV')
    expect(view.text().includes('Fastlane')).toBe(shown)
    view.unmount()
  })
})
