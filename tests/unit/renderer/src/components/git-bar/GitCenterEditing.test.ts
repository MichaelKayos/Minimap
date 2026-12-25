import { it, expect, vi } from 'vitest'
import { flushPromises } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { createFakeApi } from '@tests/unit/fake-api'
import { mountWithApp } from '@tests/unit/mount'
import { contract } from '@src/shared/contract'
import { useGitActionsStore } from '@src/renderer/src/stores/git-actions'
import { useGitWorkingStore } from '@src/renderer/src/stores/git-working'
import GitConflictEditor from '@src/renderer/src/components/git-review/GitConflictEditor.vue'
import GitRebasePlan from '@src/renderer/src/components/git-review/GitRebasePlan.vue'
import GitCenterOrigins from '@src/renderer/src/components/git-review/GitCenterOrigins.vue'
import GitRebasePause from '@src/renderer/src/components/git-review/GitRebasePause.vue'
import GitCenterHealth from '@src/renderer/src/components/git-review/GitCenterHealth.vue'
import GitCenterRecovery from '@src/renderer/src/components/git-review/GitCenterRecovery.vue'
import GitCenterAdmin from '@src/renderer/src/components/git-review/GitCenterAdmin.vue'
import GitTreeCompare from '@src/renderer/src/components/git-review/GitTreeCompare.vue'
import { useWorktreesStore } from '@src/renderer/src/stores/worktrees'
import { referenceCatalog } from '@src/renderer/src/git-bar/center-references'
import { useGitSyncStore } from '@src/renderer/src/stores/git-sync'
import { useWorkContextsStore } from '@src/renderer/src/stores/work-contexts'
import { usePullRequestsStore } from '@src/renderer/src/stores/pull-requests'
const head = 'a'.repeat(40)
const older = 'b'.repeat(40)
const base = 'c'.repeat(40)
const commit = { subject: 'Karte', author: 'Ada', time: 1700000000000, refs: [], merged: null }
function setup() {
  const api = createFakeApi()
  const pinia = createPinia()
  setActivePinia(pinia)
  const working = useGitWorkingStore()
  working.read = { kind: 'read', state: { head, branch: 'main', upstream: null, changes: [] } }
  const run = vi.spyOn(useGitActionsStore(), 'run').mockResolvedValue({ ok: true })
  api.answer(contract.gitBar.history, () => ({
    ok: true,
    line: [
      { ...commit, hash: head, parents: [older] },
      { ...commit, hash: older, parents: [base] }
    ],
    more: false
  }))
  return { api, pinia, working, run }
}
const state = { head, branch: 'main', changes: [], upstream: null }
it('vergleicht unveränderliche Worktree-Spitzen und liest offene Dateien getrennt', async () => {
  const { api, pinia } = setup()
  const worktrees = useWorktreesStore()
  worktrees.worktrees = [
    {
      path: '/repo/feature',
      branch: 'feature',
      base: 'main',
      owner: { kind: 'none' },
      state: null,
      since: 1,
      head: older
    }
  ]
  api.answer(contract.git.worktreeDetails, ({ path }) => ({
    ok: true,
    head: path ? older : head,
    ahead: 1,
    commits: [],
    files: [],
    fileCount: 0,
    uncommitted: [{ path: path ? 'B.ts' : 'A.ts', from: null, staging: 'unstaged', change: 'modified' }]
  }))
  const { wrapper } = mountWithApp(GitTreeCompare, { api, pinia, props: { head } })
  await wrapper.findAll('select')[1]!.setValue('/repo/feature')
  await wrapper.get('button').trigger('click')
  expect(wrapper.emitted('compare')).toEqual([[head, older]])
  const local = wrapper.get('details details')
  local.element.setAttribute('open', '')
  await local.trigger('toggle')
  await flushPromises()
  expect(wrapper.text()).toContain('A.ts')
  expect(wrapper.text()).toContain('B.ts')
})
it('prüft den letzten PR-Stand erst beim Aufklappen des Zustands', async () => {
  const { api, pinia } = setup()
  const load = vi.spyOn(usePullRequestsStore(), 'load').mockResolvedValue(undefined)
  const { wrapper } = mountWithApp(GitCenterHealth, { api, pinia, props: { working: state, branches: undefined } })
  const panel = wrapper.get('details')
  await panel.trigger('toggle')
  expect(load).not.toHaveBeenCalled()
  panel.element.open = true
  await panel.trigger('toggle')
  expect(load).toHaveBeenCalled()
})
it('öffnet die Rebase-Pause zum Aufteilen', async () => {
  const { api, pinia, run } = setup()
  const { wrapper } = mountWithApp(GitRebasePause, {
    api,
    pinia,
    props: { working: { ...state, rebasePause: { split: true, stamp: head } } }
  })
  await wrapper.get('button').trigger('click')
  expect(run).toHaveBeenCalledWith({ kind: 'interactive-rebase', edit: { mode: 'split', head } })
})
it('bietet die gewählte Reflog-Spitze als neuen Branch an', async () => {
  const { api, pinia, run } = setup()
  api.answer(contract.gitBar.inspect, () => ({ ok: true, text: older + '\tHEAD@{1}\treset', truncated: false }))
  const { wrapper } = mountWithApp(GitCenterRecovery, { api, pinia, props: { working: state } })
  await wrapper.get('button').trigger('click')
  await flushPromises()
  await wrapper.get('.log-entries button').trigger('click')
  expect(wrapper.emitted('browse')).toEqual([[older]])
  await wrapper.get('input').setValue('rettung')
  await wrapper.get('form').trigger('submit')
  expect(run.mock.calls[0]?.[0]).toMatchObject({ edit: { name: 'rettung', target: older, operation: 'branch' } })
})
it('bindet die Remote-Verwaltung an die gelesene Adresse und Tag-ID', async () => {
  const { api, pinia, run } = setup()
  const url = 'https://example.invalid/demo.git'
  useGitSyncStore().remotes = ['origin']
  api.answer(contract.gitBar.inspect, (q) => ({ ok: true, text: q.kind === 'address' ? url : head, truncated: false }))
  const { wrapper } = mountWithApp(GitCenterAdmin, {
    api,
    pinia,
    props: { working: state, catalog: referenceCatalog('refs/tags/v1\n') }
  })
  await wrapper.get('select').setValue('renameRemote')
  await wrapper.findAll('select')[1]!.setValue('origin')
  await flushPromises()
  await wrapper.get('input').setValue('weiter')
  await wrapper.get('form').trigger('submit')
  expect(run.mock.calls[0]?.[0]).toMatchObject({
    edit: { change: { op: 'renameRemote', previous: url, name: 'weiter' } }
  })
  await wrapper.get('select').setValue('deleteTag')
  await wrapper.findAll('select')[1]!.setValue('v1')
  await flushPromises()
  await wrapper.get('form').trigger('submit')
  expect(run.mock.calls[1]?.[0]).toMatchObject({ edit: { change: { op: 'deleteTag', name: 'v1', object: head } } })
})
it('liest die Herkunft erst beim Aufklappen und lädt dabei keine entfernten Daten', async () => {
  const { api, pinia } = setup()
  const contexts = vi.spyOn(useWorkContextsStore(), 'load').mockResolvedValue([])
  const prs = vi.spyOn(usePullRequestsStore(), 'load').mockResolvedValue(undefined)
  const { wrapper } = mountWithApp(GitCenterOrigins, { api, pinia, props: { hash: head } })
  const panel = wrapper.get('details')
  await panel.trigger('toggle')
  expect(contexts).not.toHaveBeenCalled()
  panel.element.open = true
  await panel.trigger('toggle')
  await flushPromises()
  expect(contexts).toHaveBeenCalled()
  expect(prs).toHaveBeenCalled()
  expect(wrapper.get('p').text()).toBeTruthy()
})
it('zeigt den lokalen Bereich, ändert die Reihenfolge und übergibt den bestätigten Plan', async () => {
  const { api, pinia, run } = setup()
  api.answer(contract.gitBar.inspect, () => ({ ok: true, text: '', truncated: false }))
  const { wrapper } = mountWithApp(GitRebasePlan, { api, pinia, props: { hash: older } })
  await flushPromises()
  expect(wrapper.findAll('li')).toHaveLength(2)
  expect(wrapper.get('.primary').attributes('disabled')).toBeDefined()
  await wrapper.findAll('li button')[1]!.trigger('click')
  await wrapper.get('li select').setValue('reword')
  await wrapper.get('textarea').setValue('Titel')
  await wrapper.get('.primary').trigger('click')
  await flushPromises()
  expect(run.mock.calls[0]?.[0]).toMatchObject({
    kind: 'interactive-rebase',
    edit: { base, head, rows: [{ hash: head, message: 'Titel' }, { hash: older }] }
  })
  expect(wrapper.emitted('done')).toHaveLength(1)
})
it('sperrt den Plan bei bekannter Veröffentlichung', async () => {
  const { api, pinia, run } = setup()
  api.answer(contract.gitBar.inspect, () => ({ ok: true, text: 'refs/remotes/origin/main', truncated: false }))
  const { wrapper } = mountWithApp(GitRebasePlan, { api, pinia, props: { hash: head } })
  await flushPromises()
  expect(wrapper.get('[role=alert]').text()).toBeTruthy()
  expect(wrapper.get('.primary').attributes('disabled')).toBeDefined()
  expect(run).not.toHaveBeenCalled()
})
it('löst den Block auf, erhält den Entwurf bei Ablehnung und schreibt erst auf Wunsch', async () => {
  const { api, pinia, run, working } = setup()
  const before = '<<<<<<< links\nA\n||||||| alt\nB\n=======\nC\n>>>>>>> rechts\n'
  api.answer(contract.gitBar.inspect, (query) => ({
    ok: true,
    text: query.kind === 'working' ? before : 'index',
    truncated: false
  }))
  vi.spyOn(working, 'load').mockResolvedValue(undefined)
  run.mockResolvedValueOnce({ ok: false, reason: 'refused' })
  const { wrapper } = mountWithApp(GitConflictEditor, { api, pinia, props: { path: 'app.ts' } })
  await flushPromises()
  expect(wrapper.get('.primary').attributes('disabled')).toBeDefined()
  await wrapper.get('article > button').trigger('click')
  expect(wrapper.get('textarea').element.value).toBe('A\nC\n')
  await wrapper.get('.primary').trigger('click')
  await flushPromises()
  expect(wrapper.get('[role=alert]').text()).toBeTruthy()
  await wrapper.get('textarea').setValue('D\n')
  await wrapper.get('.primary').trigger('click')
  await flushPromises()
  expect(run).toHaveBeenLastCalledWith({
    kind: 'resolve-file',
    resolution: { path: 'app.ts', index: 'index', before, after: 'D\n' }
  })
  expect(wrapper.find('textarea').exists()).toBe(false)
})
