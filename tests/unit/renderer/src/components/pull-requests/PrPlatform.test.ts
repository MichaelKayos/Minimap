/** Kennung der Plattform und die Knöpfe zum Abbrechen (azure-devops/12), in beiden Sprachen. */
import { expect, it, vi } from 'vitest'
import { flushPromises } from '@vue/test-utils'
import { pullRequests } from '@src/shared/contract/pull-requests'
import type { PrPlatform } from '@src/shared/pr-platform'
import type { PrInspection, PrResult, PrSnapshot, PullRequest } from '@src/shared/pull-requests'
import PullRequestsPage from '@src/renderer/src/components/pull-requests/PullRequestsPage.vue'
import { usePullRequestsStore } from '@src/renderer/src/stores/pull-requests'
import { createFakeApi } from '@tests/unit/fake-api'
import { mountWithApp } from '@tests/unit/mount'

const github: PrPlatform = {
  kind: 'github',
  number: 12,
  url: '',
  draft: true,
  head: 'a',
  labels: [],
  author: 'Kim',
  repository: 'x/y'
}
const azure: PrPlatform = { ...github, kind: 'azure-devops', draft: false, repository: 'org/projekt/repo' }
function item(id: string, platform: PrPlatform | null): PullRequest {
  return {
    id,
    title: id,
    description: '',
    assignees: [],
    stage: null,
    branch: id,
    base: 'main',
    worktree: null,
    contextId: null,
    platform,
    merged: false,
    closed: false,
    blockers: [],
    tickets: [],
    favorite: false,
    notes: [],
    approval: null,
    local: platform === null
  }
}
async function page(language: 'de' | 'en') {
  const api = createFakeApi()
  const items = [item('Eins', github), item('Zwei', azure), item('Drei', null)]
  const snapshot: PrSnapshot = { items, revision: 1, syncedAt: null, invalid: 0, login: null, platform: 'github' }
  const cancel = vi.fn(() => undefined)
  api.answer(pullRequests.list, () => ({ value: snapshot }))
  api.answer(pullRequests.sync, () => new Promise<PrResult<PrSnapshot>>(() => {}))
  api.answer(pullRequests.inspect, () => new Promise<PrResult<PrInspection>>(() => {}))
  api.answer(pullRequests.cancel, cancel)
  const { wrapper } = mountWithApp(PullRequestsPage, { api, language })
  await flushPromises()
  const press = async (label: string) => {
    await wrapper
      .findAll('button')
      .find((button) => button.text() === label)!
      .trigger('click')
    await flushPromises()
  }
  return { wrapper, cancel, press }
}

it.each([
  ['de', 'Offen', 'Unveröffentlicht'],
  ['en', 'Open', 'Unpublished']
] as const)('nennt in der Liste die Plattform als Wort (%s)', async (language, open, unpublished) => {
  const { wrapper } = await page(language)
  const states = wrapper.findAll('.state small').map((state) => state.text())
  expect(states).toEqual(['GitHub · Draft', 'Azure DevOps · ' + open, unpublished])
  expect(wrapper.text()).toContain('!12 Zwei')
})
it('nennt sie in den Details neben dem Repository', async () => {
  const { wrapper, press } = await page('de')
  await press('!12 Zwei')
  expect(wrapper.get('.meta').text()).toContain('Azure DevOps · org/projekt/repo')
})
it('bricht Abgleich und Details auf Klick ab; der Abgleich sperrt den Stern nicht', async () => {
  const { wrapper, cancel, press } = await page('de')
  await press('GitHub abgleichen')
  expect(wrapper.text()).toContain('Gleicht ab …')
  expect(wrapper.get('.item [aria-pressed]').attributes('disabled')).toBeUndefined()
  await press('Abbrechen')
  expect(cancel).toHaveBeenLastCalledWith({ read: 'sync' })
  usePullRequestsStore().open('Eins')
  await flushPromises()
  const details = wrapper.findAll('button').filter((button) => button.text() === 'Abbrechen')
  await details.at(-1)!.trigger('click')
  expect(cancel).toHaveBeenLastCalledWith({ read: 'inspect', call: expect.any(Number) })
  expect(usePullRequestsStore().inspecting).toBe(false)
})
