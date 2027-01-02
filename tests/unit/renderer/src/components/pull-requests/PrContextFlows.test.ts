import { deferred } from '@tests/support/deferred'
import { usePersonalTargetStore } from '@src/renderer/src/stores/personal-target'
import { pullRequests } from '@src/shared/contract/pull-requests'
import { requestClient } from '@src/renderer/src/pull-requests/client'
import { mount, flushPromises } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, it, expect, vi } from 'vitest'
import { fakeApi } from '@tests/unit/api-module'
import { session } from '@tests/unit/builders'
import { contract } from '@src/shared/contract'
import type { PullRequest, PrSnapshot } from '@src/shared/pull-requests'
import PrComposer from '@src/renderer/src/components/pull-requests/PrComposer.vue'
import PrSessionHistory from '@src/renderer/src/components/pull-requests/PrSessionHistory.vue'
import WorkContextPullRequests from '@src/renderer/src/components/work-contexts/WorkContextPullRequests.vue'
import { usePrDraftsStore } from '@src/renderer/src/stores/pr-drafts'
import { usePullRequestsStore } from '@src/renderer/src/stores/pull-requests'
import { useEnvironmentStore } from '@src/renderer/src/stores/environment'
import { useWorktreesStore } from '@src/renderer/src/stores/worktrees'
import { useSessionsStore } from '@src/renderer/src/stores/sessions'
import { useWorkContextsStore } from '@src/renderer/src/stores/work-contexts'
import { useViewStore } from '@src/renderer/src/stores/view'
import { usePrEntry } from '@src/renderer/src/composables/use-pr-entry'

const id = '7d444840-9dc0-41e8-a0e4-6c3b2b4b6f11'
const context = {
  id,
  title: 'Export',
  revision: 1,
  projectId: '0c1a5f2e-62d6-4f7b-9a26-0e0f7a6f5e11',
  entries: [],
  conflicts: [],
  created: 1,
  updated: 1
}
const csv: PullRequest = {
  id: 'csv',
  title: 'CSV',
  description: '',
  assignees: [],
  stage: 'design',
  branch: 'csv',
  base: 'main',
  worktree: '/csv',
  contextId: id,
  platform: null,
  merged: false,
  closed: false,
  blockers: [],
  tickets: [],
  favorite: false,
  notes: [],
  approval: null,
  local: true
}
const preview = { ...csv, id: 'preview', title: 'Vorschau', branch: 'preview', worktree: '/preview' }
const foreign = {
  ...csv,
  id: 'foreign',
  local: false,
  worktree: null,
  platform: {
    kind: 'github' as const,
    head: 'a'.repeat(40),
    repository: 'org/example',
    url: 'https://github.com/org/example/pull/42',
    draft: true,
    author: 'test',
    number: 42,
    labels: []
  }
}
const inspection = {
  head: foreign.platform.head,
  base: 'b'.repeat(40),
  diff: '+geprüft',
  dirty: true,
  commits: [],
  checks: [],
  comments: []
}
const snapshot: PrSnapshot = { items: [csv, preview, foreign], revision: 2, invalid: 0, login: null, syncedAt: null }
const mountOptions = () => ({ global: { plugins: [setActivePinia(createPinia())] } })

beforeEach(() => {
  const api = fakeApi()
  api.answer(contract.gitBar.branches, () => ({
    ok: true,
    defaultRemote: 'main',
    remote: [],
    local: ['main', 'another', 'ignored'].map((name) => ({
      name,
      current: name === 'main',
      upstream: null,
      ahead: 0,
      behind: 0,
      time: 0,
      worktree: null
    }))
  }))
  api.answer(contract.native.capabilities, () => ({
    value: {
      version: '1',
      profiles: ['read-only'],
      models: [{ id: 'one', efforts: [], defaultEffort: null }],
      features: { sandbox: 'confirmed', stream: 'confirmed' }
    }
  }))
  api.answer(pullRequests.list, () => ({ value: snapshot }))
  api.answer(pullRequests.change, () => ({ value: snapshot }))
  api.answer(pullRequests.inspect, () => ({ value: inspection }))
  api.answer(contract.workContexts.create, () => ({ value: context }))
  api.answer(contract.workContexts.list, () => ({ value: [context] }))
})

describe('Vom Arbeitsstand zum PR-Entwurf', () => {
  it('bereitet aus einem Ticket nur den Entwurf vor und legt Dubletten nicht zweimal an', async () => {
    const options = mountOptions()
    const navigation = vi.spyOn(useViewStore(), 'navigate').mockResolvedValue(true)
    const { begin, withEntry } = usePrEntry()
    const ticket = '.scratch/export/issues/42-export.md'
    const seed = {
      title: 'Export',
      prompt: 'Exportieren',
      tickets: [ticket, ticket],
      links: [{ kind: 'ticket' as const, ref: ticket }]
    }
    const menu = withEntry([], () => seed)
    menu[0]!.run()
    await flushPromises()
    const store = usePullRequestsStore()
    expect(store.creating).toBe(true)
    const wrapper = mount(PrComposer, options)
    await flushPromises()
    expect(wrapper.get<HTMLTextAreaElement>('textarea').element.value).toBe(seed.prompt)
    const draft = usePrDraftsStore().get('new:')
    expect(draft.tickets).toBe(ticket)
    await begin(seed)
    expect(draft.links).toHaveLength(1)
    draft.busy = true
    await begin({ ...seed, prompt: 'Kein Überschreiben' })
    expect(draft.prompt).not.toContain('Kein Überschreiben')
    draft.busy = false
    navigation.mockResolvedValue(false)
    store.showList('')
    await begin()
    expect(store.creating).toBe(false)
    expect(requestClient(fakeApi()).create).not.toHaveBeenCalled()
    wrapper.unmount()
  })

  it('bietet nur freie zugeordnete Arbeitskopien an und übergibt die Wahl ausdrücklich', async () => {
    const options = mountOptions()
    const api = fakeApi()
    useEnvironmentStore().environment = { name: 'Export', path: '/here' }
    useWorktreesStore().worktrees = [
      { path: '/other', branch: 'another', base: 'main', owner: { kind: 'none' }, state: null, since: 1 }
    ]
    const paths = ['/here', '/other', '/busy', '/unknown']
    api.answer(contract.workContexts.assignments, () => ({
      value: paths.map((path, i) => ({
        contextId: id,
        checkoutId: id,
        path,
        title: 'Export',
        state: 'active' as const,
        created: 1,
        status: 'present' as const,
        here: i === 0
      }))
    }))
    api.answer(contract.native.folders, () => ({
      value: paths.map((path) => ({ key: path, path, busy: path === '/busy' }))
    }))
    const submit = vi.spyOn(usePrDraftsStore(), 'submit').mockResolvedValue({ id, pr: preview })
    const wrapper = mount(PrComposer, { ...options, props: { contextId: id } })
    await flushPromises()
    const choices = wrapper.findAll('select').find((s) => s.text().includes('another'))!
    expect(choices.text()).toContain('main')
    expect(choices.text()).not.toContain('ignored')
    await choices.setValue('another')
    await wrapper.get('textarea').setValue('Testlauf')
    await wrapper.get('form').trigger('submit')
    await flushPromises()
    expect(submit).toHaveBeenCalledWith(
      'new:' + id,
      expect.objectContaining({
        contextId: id,
        fields: expect.objectContaining({ title: 'Testlauf', branch: 'another', base: 'main', reuse: true })
      })
    )
    expect(wrapper.emitted('created')).toEqual([[preview.id]])
    expect(wrapper.emitted('started')).toEqual([[id]])
    wrapper.unmount()
  })

  it('verhindert einen leeren Auftrag und die Planung ohne Projektordner', async () => {
    const options = mountOptions()
    const submit = vi.spyOn(usePrDraftsStore(), 'submit').mockResolvedValue(undefined)
    const wrapper = mount(PrComposer, { ...options, props: { contextId: id, planning: true } })
    await wrapper.get('form').trigger('submit')
    await wrapper.get('textarea').setValue('Planen')
    await wrapper.get('form').trigger('submit')
    expect(submit).not.toHaveBeenCalled()
    useEnvironmentStore().environment = { name: 'Export', path: '/here' }
    await wrapper.get('form').trigger('submit')
    expect(submit).toHaveBeenCalledWith('plan:' + id, expect.objectContaining({ planningPath: '/here' }))
    expect(wrapper.emitted('started')).toBeUndefined()
    wrapper.unmount()
  })
})

describe('Review und Weiterarbeit am Arbeitsstand', () => {
  it('ordnet einen fremden PR einem neuen oder vorhandenen Arbeitsstand zu', async () => {
    const options = mountOptions()
    const requests = usePullRequestsStore()
    requests.snapshot = snapshot
    const contexts = useWorkContextsStore()
    contexts.contexts = [context]
    const wrapper = mount(PrComposer, { ...options, props: { pr: { ...foreign, contextId: null } } })
    await wrapper.get('button').trigger('click')
    await flushPromises()
    expect(fakeApi().workContexts.create).toHaveBeenCalledOnce()
    await wrapper.get('select').setValue(id)
    await wrapper.get('button').trigger('click')
    await flushPromises()
    expect(fakeApi().workContexts.create).toHaveBeenCalledOnce()
    expect(requestClient(fakeApi()).change).toHaveBeenCalledWith({
      revision: 2,
      action: { kind: 'assign', id: foreign.id, contextId: id }
    })
    expect(fakeApi().native.open).not.toHaveBeenCalled()
    wrapper.unmount()
  })

  it('übergibt nur den ausgewählten Diff und sperrt die Prüfung bei einer unklaren Zustellung', async () => {
    const options = mountOptions()
    const requests = usePullRequestsStore()
    const drafts = usePrDraftsStore()
    const submit = vi.spyOn(drafts, 'submit').mockResolvedValue(undefined)
    const wrapper = mount(PrComposer, { ...options, props: { pr: foreign } })
    const send = () => wrapper.get('form').trigger('submit')
    await send()
    await wrapper.get('textarea').setValue('Prüfen')
    requests.open(foreign.id)
    requests.inspection = inspection
    await send()
    expect(submit).not.toHaveBeenCalled()
    useEnvironmentStore().environment = { name: 'Export', path: '/here' }
    await send()
    expect(submit.mock.calls[0]?.[1].review).toEqual({ head: inspection.head, base: inspection.base, path: '/here' })
    await wrapper.get('input[type="checkbox"]').setValue(true)
    await send()
    expect(submit.mock.calls[1]?.[1].review?.diff).toBe(inspection.diff)
    const draft = drafts.get('review:' + foreign.id)
    Object.assign(draft, { unclearPrompt: ' Prüfen ', error: 'dispatchUnclear' })
    await send()
    expect(wrapper.get('[role=alert]').text()).toContain('Versand unklar')
    expect(wrapper.get('button[type="submit"]').attributes('disabled')).toBeDefined()
    await wrapper.get('textarea').setValue('Noch einmal prüfen')
    expect(wrapper.find('[role=alert]').exists()).toBe(false)
    expect(wrapper.get('button[type="submit"]').attributes('disabled')).toBeUndefined()
    draft.busy = true
    await send()
    draft.busy = false
    draft.submitted = true
    await send()
    expect(wrapper.get('fieldset').attributes('disabled')).toBeDefined()
    expect(submit).toHaveBeenCalledTimes(2)
    wrapper.unmount()
  })

  it('zeigt nur Sessions des PRs und überträgt die Zusammenfassung erst nach bewusster Wahl', async () => {
    const options = mountOptions()
    const requests = usePullRequestsStore()
    const old = session({ id: 'old', title: 'Alter Chat', lastActivity: 1 })
    const recent = session({ id: 'new', title: 'Neuester Chat', lastActivity: 2 })
    const extra = session({ id: 'other', title: 'Anderer PR', lastActivity: 3 })
    useSessionsStore().sessions = [old, recent, extra]
    const source = { ...csv, sessions: [old.id, recent.id] }
    requests.snapshot = {
      ...snapshot,
      items: [
        source,
        preview,
        foreign,
        { ...preview, id: 'other', contextId: 'fremd' },
        { ...preview, id: 'done', merged: true }
      ]
    }
    requests.open(csv.id)
    const wrapper = mount(PrSessionHistory, { ...options, props: { pr: source } })
    expect(wrapper.findAll('li')).toHaveLength(2)
    expect(wrapper.get('li').text()).toContain('Neuester Chat')
    expect(wrapper.findAll('option')).toHaveLength(2)
    const target = usePrDraftsStore().get('pr:' + preview.id)
    target.prompt = 'Vorhandener Entwurf'
    target.busy = true
    await wrapper.get('select').setValue(preview.id)
    await wrapper.get('textarea').setValue('Ergebnis übernehmen')
    await wrapper.get('details button').trigger('click')
    expect(requests.id).toBe(csv.id)
    target.busy = false
    await wrapper.get('details button').trigger('click')
    expect(requests.id).toBe(preview.id)
    expect(target.prompt).toBe('Vorhandener Entwurf\n\nCSV → Vorschau\n\nErgebnis übernehmen')
    expect(fakeApi().native.start).not.toHaveBeenCalled()
    wrapper.unmount()
  })

  it('aktualisiert den Vergleich beim Wechsel des PRs und zeigt fehlende Prüfdaten als Status', async () => {
    const options = mountOptions()
    // Nur der lokale Vergleich: Die Plattform fragt diese Ansicht nicht.
    fakeApi().answer(pullRequests.inspect, ({ id: target, local }) =>
      local && target === csv.id ? { value: inspection } : { reason: 'missing' }
    )
    const wrapper = mount(WorkContextPullRequests, { ...options, props: { id, locked: false } })
    await flushPromises()
    expect(wrapper.get('pre').text()).toContain(inspection.diff)
    const select = wrapper.get('select')
    await select.setValue(preview.id)
    await flushPromises()
    expect(wrapper.get('pre').text()).toContain('fehlt')
    expect(wrapper.text()).not.toContain(inspection.diff)
    await select.setValue('plan')
    await flushPromises()
    expect(wrapper.find('pre').exists()).toBe(false)
    wrapper.unmount()
  })
})

it('prüft den Text auch nach der Rückfrage zur persönlichen Arbeitskopie erneut', async () => {
  const options = mountOptions()
  const read = deferred<void>()
  const target = deferred<void>()
  const personal = usePersonalTargetStore()
  vi.spyOn(personal, 'isPersonal').mockReturnValue(true)
  vi.spyOn(personal, 'destination').mockImplementation(async () => {
    await target.promise
    return { path: '/csv', contextId: id }
  })
  const submit = vi.spyOn(usePrDraftsStore(), 'submit').mockResolvedValue(undefined)
  fakeApi().answer(contract.native.composerDraft, async () => {
    await read.promise
    return { value: { text: 'Alt', revision: 'A', quote: '', items: [], references: [] } }
  })
  const wrapper = mount(PrComposer, { ...options, props: { pr: csv } })
  await wrapper.get('textarea').setValue('Neu')
  await wrapper.get('form').trigger('submit')
  expect(personal.destination).toHaveBeenCalledWith('/csv')
  read.resolve()
  await flushPromises()
  target.resolve()
  await flushPromises()
  expect(submit).not.toHaveBeenCalled()
  expect(wrapper.get('[role=alert]').text()).toContain('Prüfe ihn')
  expect(wrapper.get<HTMLTextAreaElement>('textarea').element.value).toBe('Alt\n\nNeu')
  wrapper.unmount()
})
