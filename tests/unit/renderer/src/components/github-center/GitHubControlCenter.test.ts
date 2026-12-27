import { describe, it, expect, vi } from 'vitest'
import { flushPromises } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { mountWithApp } from '@tests/unit/mount'
import { createFakeApi } from '@tests/unit/fake-api'
import { pullRequests } from '@src/shared/contract/pull-requests'
import { contract } from '@src/shared/contract'
import type { PullRequest, PrSnapshot, PrAction } from '@src/shared/pull-requests'
import { useWorkContextsStore } from '@src/renderer/src/stores/work-contexts'
import { usePullRequestsStore } from '@src/renderer/src/stores/pull-requests'
import { useSettingsStore } from '@src/renderer/src/stores/settings'
import { useViewStore } from '@src/renderer/src/stores/view'
import GitHubControlCenter from '@src/renderer/src/components/github-center/GitHubControlCenter.vue'
import { useDialogsStore } from '@src/renderer/src/stores/dialogs'
import PluginPageLink from '@src/renderer/src/components/frame/PluginPageLink.vue'
const head = 'a'.repeat(40)
const base = 'b'.repeat(40)
const github = {
  kind: 'github' as const,
  repository: 'org/demo',
  author: 'Ada',
  head,
  number: 43,
  url: 'https://github.com/org/demo/pull/43',
  draft: true,
  labels: ['ready-for-feedback']
}
const item: PullRequest = {
  id: 'remote',
  title: 'Map',
  description: 'Map',
  stage: 'in-review',
  branch: 'map',
  base: 'main',
  platform: github,
  assignees: [],
  contextId: null,
  worktree: null,
  local: false,
  notes: [],
  closed: false,
  merged: false,
  approval: null,
  blockers: [],
  tickets: [],
  favorite: false
}
async function page(
  items: PullRequest[] = [
    item,
    { ...item, id: 'only', title: 'Local work', branch: 'test', local: true, platform: null }
  ]
) {
  const api = createFakeApi()
  api.answer(pullRequests.claim, () => ({ value: null }))
  const pinia = createPinia()
  setActivePinia(pinia)
  useWorkContextsStore().loaded = true
  const snapshot: PrSnapshot = { items, revision: 7, login: 'Ada', syncedAt: 12345678, invalid: 0, platform: 'github' }
  const change = vi.fn((_input: { revision: number; action: PrAction }) => ({ value: snapshot }))
  const sync = vi.fn(() => ({ value: snapshot }))
  api.answer(pullRequests.sync, sync)
  const inspect = vi.fn((_input: { id: string; local?: boolean }) => ({
    value: {
      head,
      base,
      dirty: false,
      diff: 'diff demo',
      checksPassed: true,
      checks: [{ name: 'Linux', state: 'passed' as const }],
      comments: ['Question'],
      commits: ['Map'],
      repository: 'org/demo',
      login: 'Ada',
      discussion: {
        repository: 'org/demo',
        number: 43,
        head,
        login: 'Ada',
        description: 'Map',
        threads: [{ id: 7, title: 'Question' }]
      }
    }
  }))
  api.answer(pullRequests.list, () => ({ value: snapshot }))
  api.answer(pullRequests.change, change)
  api.answer(pullRequests.inspect, inspect)
  api.answer(contract.gitBar.branches, () => ({ ok: true, local: [], remote: [], defaultRemote: null }))
  const { wrapper } = mountWithApp(GitHubControlCenter, { api, pinia, language: 'en' })
  await flushPromises()
  const button = (label: string) => wrapper.findAll('button').find((b) => b.text().trim() === label)!
  return { api, wrapper, store: usePullRequestsStore(), change, sync, inspect, button }
}
describe('GitHub-Kontrollzentrum', () => {
  it('lädt Actions auf Wunsch und wiederholt fehlgeschlagene Jobs nur nach Bestätigung', async () => {
    const { api, wrapper } = await page()
    const run = {
      id: 71,
      run_number: 4,
      run_attempt: 2,
      name: 'Prüfung',
      head_sha: head,
      event: 'push',
      status: 'completed',
      conclusion: 'failure',
      created_at: '2026-01-03'
    }
    api.answer(pullRequests.workflows, ({ op }) => {
      if (op === 'list') return { value: { kind: 'runs', runs: [run], more: false } }
      if (op === 'logs') return { value: { kind: 'logs', text: 'Prüffehler', truncated: true } }
      return { value: { kind: 'queued' } }
    })
    await wrapper.get('.request').trigger('click')
    await flushPromises()
    await wrapper.get('.runs button').trigger('click')
    await flushPromises()
    const buttons = wrapper.findAll('.runs article button')
    await buttons[0]!.trigger('click')
    await flushPromises()
    expect(wrapper.get('.runs pre').text()).toBe('Prüffehler')
    const confirm = vi.spyOn(useDialogsStore(), 'confirm').mockResolvedValueOnce(false).mockResolvedValueOnce(true)
    await buttons[1]!.trigger('click')
    await flushPromises()
    expect(confirm).toHaveBeenCalledOnce()
    expect(wrapper.find('.runs pre').exists()).toBe(true)
    await buttons[1]!.trigger('click')
    await flushPromises()
    expect(wrapper.get('.runs').text()).toContain('Rerun requested')
  })
  it('nutzt die bekannte Liste und synchronisiert erst auf Wunsch', async () => {
    const { wrapper, change, sync, inspect, button } = await page()
    expect(wrapper.text()).toContain('@Ada')
    expect(wrapper.findAll('.request')).toHaveLength(2)
    await wrapper.get('.choices select').setValue('github')
    expect(wrapper.findAll('.request')).toHaveLength(1)
    expect(wrapper.get('.request').text()).toContain('#43')
    await wrapper.get('.choices select').setValue('all')
    expect(inspect).not.toHaveBeenCalled()
    expect(change).not.toHaveBeenCalled()
    await wrapper.get('input[type=search]').setValue('ada')
    expect(wrapper.findAll('.request')).toHaveLength(1)
    await wrapper.get('input[type=search]').setValue('niemand')
    await button('Reset filters').trigger('click')
    expect(wrapper.findAll('.request')).toHaveLength(2)
    await button('Sync GitHub').trigger('click')
    expect(sync).toHaveBeenCalledOnce()
    expect(change).not.toHaveBeenCalled()
  })
  it('behält Auswahl und Entwurf bei Dateidiff, Diskussion und Vorschau', async () => {
    const { wrapper, store, change, inspect, button } = await page()
    await wrapper.get('.request').trigger('click')
    await flushPromises()
    expect(store.selected?.id).toBe('remote')
    expect(wrapper.text()).toContain('LinuxPassed')
    await button('Changes').trigger('click')
    expect(wrapper.text()).toContain('diff demo')
    await button('Discussion').trigger('click')
    await flushPromises()
    const comment = wrapper.get('textarea[maxlength="10000"]')
    await comment.setValue('Feedback')
    await button('Changes').trigger('click')
    await button('Discussion').trigger('click')
    expect(wrapper.get('textarea[maxlength="10000"]').element).toHaveProperty('value', 'Feedback')
    expect(change).not.toHaveBeenCalled()
    const fetched = () => inspect.mock.calls.filter(([input]) => !input.local)
    expect(fetched()).toHaveLength(1)
    await button('Preview comment').trigger('click')
    expect(wrapper.text()).toContain('Anyone with access can read this on GitHub')
    expect(change).not.toHaveBeenCalled()
    await button('Send to GitHub').trigger('click')
    await flushPromises()
    expect(change).toHaveBeenCalledExactlyOnceWith({
      revision: 7,
      action: {
        kind: 'remote',
        id: 'remote',
        request: {
          op: 'comment',
          repository: 'org/demo',
          number: 43,
          login: 'Ada',
          head,
          body: 'Feedback',
          reply: null
        }
      }
    })
    expect(fetched()).toHaveLength(2)
    expect(wrapper.get('textarea[maxlength="10000"]').element).toHaveProperty('value', '')
  })
  it('zeigt und zählt keine PRs von Azure DevOps', async () => {
    const platform = { ...github, kind: 'azure-devops' as const, repository: 'org/projekt/repo' }
    const azure = { ...item, id: 'azure', title: 'Aus Azure', branch: 'azure', platform }
    const only = await page([item])
    const both = await page([item, azure])
    expect(both.wrapper.text()).toBe(only.wrapper.text())
    both.store.open('azure')
    await flushPromises()
    expect(both.store.id).toBeUndefined()
    expect(both.wrapper.text()).not.toContain('Aus Azure')
  })
  it('zeigt auch ohne PR den Entwurf und erlaubt die Rückkehr zur Liste', async () => {
    const { wrapper, store, button } = await page([])
    expect(wrapper.text()).toContain('Sync GitHub')
    await button('New PR').trigger('click')
    await flushPromises()
    expect(store.creating).toBe(true)
    await button('Show pull requests').trigger('click')
    expect(store.creating).toBe(false)
  })
  it('hält Projektfilter und PR-Auswahl getrennt und verwendet die vorhandenen Review-Regeln', async () => {
    const { wrapper, store, button } = await page()
    await wrapper.get('.groups button').trigger('click')
    await flushPromises()
    expect(wrapper.findAll('.request')).toHaveLength(2)
    await wrapper.get('select').setValue('local')
    await wrapper.get('.request').trigger('click')
    await flushPromises()
    expect(store.selected?.id).toBe('only')
    await button('Review').trigger('click')
    await flushPromises()
    expect(store.tab).toBe('review')
  })
  it('versteckt den Einstieg bei abgeschalteter PR-Erweiterung', async () => {
    const { wrapper } = mountWithApp(PluginPageLink, { props: { page: 'githubControlCenter' } })
    expect(wrapper.text()).toContain('GitHub-Kontrollzentrum')
    await wrapper.get('button').trigger('click')
    await flushPromises()
    expect(useViewStore().page).toBe('githubControlCenter')
    await useViewStore().navigate({ type: 'grid' })
    const settings = useSettingsStore()
    settings.values = { ...settings.values, pluginSwitches: { 'pull-requests': 'off' } }
    await flushPromises()
    expect(wrapper.find('button').exists()).toBe(false)
  })
})
