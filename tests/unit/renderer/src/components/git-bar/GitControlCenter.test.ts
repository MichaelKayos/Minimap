import { flushPromises } from '@vue/test-utils'
import { describe, it, expect, vi } from 'vitest'
import { mountWithApp } from '@tests/unit/mount'
import { createFakeApi } from '@tests/unit/fake-api'
import { contract } from '@src/shared/contract'
import { pullRequests } from '@src/shared/contract/pull-requests'
import { usePullRequestsStore } from '@src/renderer/src/stores/pull-requests'
import GitControlCenter from '@src/renderer/src/components/git-review/GitControlCenter.vue'
import GitBar from '@src/renderer/src/components/git-bar/GitBar.vue'
import { useViewStore } from '@src/renderer/src/stores/view'
import { useSettingsStore } from '@src/renderer/src/stores/settings'
import { useGitConflictsStore } from '@src/renderer/src/stores/git-conflicts'
import { useGitCheckoutStore } from '@src/renderer/src/stores/git-checkout'
import { useGitSyncStore } from '@src/renderer/src/stores/git-sync'
import { useGitWorkingStore } from '@src/renderer/src/stores/git-working'
import { useWorktreesStore } from '@src/renderer/src/stores/worktrees'
import { useEnvironmentStore } from '@src/renderer/src/stores/environment'
import { useDialogsStore } from '@src/renderer/src/stores/dialogs'
const hash = 'a'.repeat(40)
const commit = { hash, subject: 'Karte', author: 'Ada', parents: [], time: 1700000000000, refs: ['main'] }
function repository() {
  const api = createFakeApi()
  api.answer(contract.gitBar.syncInfo, () => ({ ok: true, fetchedAt: null, remotes: ['origin'] }))
  api.answer(contract.gitBar.inspect, () => ({ ok: true, text: 'refs/heads/main\nrefs/tags/v1\n', truncated: false }))
  api.answer(contract.gitBar.stashes, () => ({ ok: true, stashes: [] }))
  api.answer(contract.gitBar.workingState, () => ({
    ok: true,
    head: hash,
    branch: 'main',
    upstream: null,
    changes: [
      {
        path: 'app.ts',
        from: null,
        change: 'modified',
        staging: 'partly',
        staged: { added: 1, deleted: 0 },
        unstaged: { added: 2, deleted: 0 }
      }
    ]
  }))
  api.answer(contract.gitBar.history, () => ({ ok: true, line: [{ ...commit, merged: null }], more: false }))
  api.answer(contract.gitBar.branches, () => ({ ok: true, local: [], remote: [], defaultRemote: null }))
  api.answer(contract.gitBar.diff, () => ({ ok: true, patch: '', truncated: false }))
  api.answer(contract.gitBar.commit, () => ({
    ok: true,
    ...commit,
    body: 'Beschreibung',
    files: [{ path: 'app.ts', from: null, change: 'added', added: 1, deleted: 0 }],
    fileCount: 1
  }))
  return api
}
describe('Git-Kontrollzentrum', () => {
  it('begrenzt die sichtbaren Pfade, durchsucht aber auch spätere Seiten', async () => {
    const api = repository()
    const list = Array.from({ length: 205 }, (_, index) => 'src/datei-' + index).join('\0')
    api.answer(contract.gitBar.inspect, (query) => ({
      ok: true,
      truncated: false,
      text: query.kind === 'tree' ? list : ''
    }))
    const { wrapper } = mountWithApp(GitControlCenter, { api })
    await flushPromises()
    await wrapper.get('.inspector .commands button').trigger('click')
    await flushPromises()
    expect(wrapper.findAll('.path-list button')).toHaveLength(100)
    await wrapper.get('.pages button:last-child').trigger('click')
    expect(wrapper.get('.path-list button').text()).toBe('src/datei-100')
    await wrapper.get('.paths input').setValue('datei-204')
    expect(wrapper.get('.path-list button').text()).toBe('src/datei-204')
  })
  it('unterscheidet lokales Tag und entfernten Branch und liest nach einem Fetch die Referenzen neu', async () => {
    const api = repository()
    api.answer(contract.gitBar.inspect, () => ({
      ok: true,
      text: 'refs/heads/main\nrefs/tags/main\nrefs/remotes/fork/main\n',
      truncated: false
    }))
    api.answer(contract.gitBar.syncInfo, () => ({
      ok: true,
      fetchedAt: null,
      remotes: ['origin', 'fork'],
      shallow: true
    }))
    api.answer(contract.gitActions.run, () => ({ ok: true }))
    const { wrapper } = mountWithApp(GitControlCenter, { api })
    useEnvironmentStore().environment = { name: 'Demo', path: '/demo' }
    await flushPromises()
    expect(wrapper.findAll('.refs .row').map((row) => row.text())).toEqual(['fork/main', 'main'])
    await wrapper.get('.refs .row').trigger('click')
    await flushPromises()
    expect(api.gitBar.history).toHaveBeenLastCalledWith(
      expect.objectContaining({ scope: expect.objectContaining({ ref: 'refs/remotes/fork/main' }) })
    )
    expect(api.gitActions.run).not.toHaveBeenCalled()
    await wrapper.get('.remote-source select').setValue('fork')
    const confirm = vi.spyOn(useDialogsStore(), 'confirm').mockResolvedValueOnce(false).mockResolvedValue(true)
    await wrapper.get('.remote-tools > button').trigger('click')
    await flushPromises()
    expect(api.gitActions.run).not.toHaveBeenCalled()
    const before = api.gitBar.history.mock.calls.length
    await wrapper.get('.remote-tools > button').trigger('click')
    await flushPromises()
    expect(confirm).toHaveBeenCalledTimes(2)
    expect(api.gitActions.run).toHaveBeenCalledWith(
      expect.objectContaining({ action: { kind: 'fetch', source: { remote: 'fork', unshallow: true } } })
    )
    expect(api.gitBar.history.mock.calls.length).toBeGreaterThan(before)
  })
  it('übergibt nur das bestätigte Ziel an die vorhandene Worktree-Verwaltung', async () => {
    const api = repository()
    const expected = { branch: 'test', path: '/repo.worktrees/test' }
    api.answer(contract.newSession.worktreeForm, () => ({
      short: 'test',
      dirty: false,
      bases: ['main'],
      base: 'main',
      names: { ...expected, name: 'test' }
    }))
    api.answer(contract.newSession.packageWorktree, () => ({ ok: true, ...expected, base: hash }))
    const { wrapper } = mountWithApp(GitControlCenter, { api })
    useWorktreesStore().support = 'git'
    const confirm = vi.spyOn(useDialogsStore(), 'confirm').mockResolvedValueOnce(false).mockResolvedValue(true)
    await flushPromises()
    await wrapper.get('[data-row]').trigger('click')
    await flushPromises()
    await wrapper.get('.new-tree').trigger('click')
    await flushPromises()
    expect(api.newSession.packageWorktree).not.toHaveBeenCalled()
    await wrapper.get('.new-tree').trigger('click')
    await flushPromises()
    expect(confirm).toHaveBeenCalledWith(expect.objectContaining({ body: expect.stringContaining(expected.path) }))
    expect(api.newSession.packageWorktree).toHaveBeenCalledWith({ base: hash, short: 'test', expected })
  })
  it('übergibt den Teil-Push an die Git-Leiste und öffnet deren Terminal', async () => {
    const { wrapper } = mountWithApp(GitControlCenter, { api: repository() })
    await flushPromises()
    useEnvironmentStore().environment = { name: 'repo', path: '/repo' }
    const push = vi.spyOn(useGitSyncStore(), 'push').mockResolvedValue(true)
    useGitWorkingStore().read = {
      kind: 'read',
      state: {
        head: hash,
        branch: 'main',
        upstream: 'origin/main',
        changes: [],
        review: {
          head: hash,
          branch: 'main',
          stamp: '1'.repeat(64),
          location: '2'.repeat(64),
          push: { target: 'main', remote: 'origin', endpoint: '3'.repeat(64) }
        }
      }
    }
    await wrapper.get('[data-row]').trigger('click')
    await flushPromises()
    await wrapper.get('.inspector .commands button:last-child').trigger('click')
    await flushPromises()
    expect(push).toHaveBeenCalledWith({ through: hash })
  })
  it('zeigt alle Konfliktstufen und nutzt den vorhandenen Merge-Abbruch', async () => {
    const { api, wrapper } = mountWithApp(GitControlCenter, { api: repository() })
    await flushPromises()
    const checkout = useGitCheckoutStore()
    checkout.checkout = { operation: 'merge', ahead: 0, behind: 0, changes: 1, conflicts: 1 }
    api.answer(contract.gitBar.workingState, () => ({
      ok: true,
      head: hash,
      branch: 'main',
      upstream: null,
      changes: [{ change: 'conflict', staged: null, unstaged: null, path: 'app.ts', from: null, staging: 'unstaged' }]
    }))
    const abort = vi.spyOn(useGitConflictsStore(), 'abort').mockResolvedValue(false)
    await flushPromises()
    expect(wrapper.get('.recovery button').attributes('disabled')).toBeDefined()
    await wrapper.get('.recovery button:last-child').trigger('click')
    expect(abort).toHaveBeenCalledWith('merge', 1)
    await wrapper.get('aside .change .row').trigger('click')
    await wrapper.get('.inspector .commands button:last-child').trigger('click')
    await flushPromises()
    for (const stage of [1, 2, 3])
      expect(api.gitBar.inspect).toHaveBeenCalledWith({ kind: 'index', path: 'app.ts', stage })
    expect(api.gitBar.inspect).toHaveBeenCalledWith({ kind: 'working', path: 'app.ts' })
  })
  it('übergibt lokale Aufträge und das Überspringen an die bestehende Git-Sperre', async () => {
    const api = repository()
    api.answer(contract.gitActions.run, () => ({ ok: true }))
    const { wrapper } = mountWithApp(GitControlCenter, { api })
    await flushPromises()
    await wrapper.get('.edit input').setValue('new')
    await wrapper.get('.edit form').trigger('submit')
    await flushPromises()
    expect(api.gitActions.run).toHaveBeenCalledWith(
      expect.objectContaining({
        action: {
          kind: 'revision',
          edit: { operation: 'branch', name: 'new', branch: 'main', head: hash, target: hash }
        }
      })
    )
    useGitCheckoutStore().checkout = { operation: 'rebase', ahead: 0, behind: 0, changes: 0, conflicts: 0 }
    await flushPromises()
    await wrapper.findAll('.recovery button')[1]!.trigger('click')
    await flushPromises()
    expect(api.gitActions.run).toHaveBeenLastCalledWith(
      expect.objectContaining({
        action: {
          kind: 'revision',
          edit: { operation: 'resume', process: 'rebase', step: 'skip', branch: 'main', head: hash }
        }
      })
    )
  })
  it('zeigt die Dateien aus dem geteilten Stash-Store und öffnet den Stash-Diff', async () => {
    const api = repository()
    api.answer(contract.gitBar.stashes, () => ({
      ok: true,
      stashes: [{ hash, index: 0, branch: 'main', message: 'Arbeit', untracked: null, time: 1 }]
    }))
    api.answer(contract.gitBar.stashFiles, () => ({
      ok: true,
      files: [{ path: 'app.ts', change: 'modified', added: 1, deleted: 1, untracked: false, from: null }],
      fileCount: 1
    }))
    const { wrapper } = mountWithApp(GitControlCenter, { api })
    await flushPromises()
    await wrapper.get('aside button[aria-expanded]').trigger('click')
    await flushPromises()
    await wrapper.get('aside .files button').trigger('click')
    await flushPromises()
    expect(api.gitBar.diff).toHaveBeenCalledWith({ kind: 'stash', hash, index: 0, from: null, path: 'app.ts' })
  })
  it('hält beim Vergleich beide Spitzen fest und zeigt die Datei im gemeinsamen Diff', async () => {
    const api = repository()
    const tip = 'b'.repeat(40)
    api.answer(contract.gitBar.compare, (query) => ({
      ok: true,
      base: hash,
      tip,
      files: [{ path: 'app.ts', from: null, change: 'modified', added: 1, deleted: 1 }],
      fileCount: 1,
      truncated: false,
      patch: query.path ? '@@ -1 +1 @@\n-alt\n+neu\n' : ''
    }))
    const { wrapper } = mountWithApp(GitControlCenter, { api })
    await flushPromises()
    await wrapper.get('.filters .line button').trigger('click')
    await wrapper.get('.inspector form input[list]').setValue('refs/heads/main')
    await wrapper.get('.inspector form label:last-of-type input').setValue('refs/tags/v1')
    await wrapper.get('.inspector form').trigger('submit')
    await flushPromises()
    await wrapper.get('.inspector .file-row').trigger('click')
    await flushPromises()
    expect(api.gitBar.compare).toHaveBeenLastCalledWith({ base: hash, tip, path: 'app.ts' })
    expect(wrapper.get('.inspector .diff').text()).toContain('neu')
  })
  it('teilt Arbeitskopie, Stashes und Branches mit der Leiste und behält sie nach deren Schließen', async () => {
    const api = repository()
    api.answer(contract.gitBar.syncInfo, () => ({ ok: true, fetchedAt: null, remotes: ['origin'] }))
    const center = mountWithApp(GitControlCenter, { api })
    await flushPromises()
    const bar = mountWithApp(GitBar, { api, pinia: center.pinia })
    await flushPromises()
    expect(api.gitBar.workingState).toHaveBeenCalledTimes(1)
    expect(api.gitBar.branches).toHaveBeenCalledTimes(1)
    expect(api.gitBar.stashes).toHaveBeenCalledTimes(1)
    bar.wrapper.unmount()
    await flushPromises()
    expect(center.wrapper.get('aside').text()).toContain('app.ts')
  })
  it('nutzt die PR-Liste des Projekts und gleicht GitHub erst nach dem ausdrücklichen Klick ab', async () => {
    const api = repository()
    const snapshot = { items: [], revision: 3, login: null, syncedAt: null, invalid: 0 }
    api.answer(pullRequests.list, () => ({ value: snapshot }))
    const sync = vi.fn(() => ({ value: snapshot }))
    api.answer(pullRequests.sync, sync)
    const { wrapper } = mountWithApp(GitControlCenter, { api })
    await flushPromises()
    const requests = wrapper.get('details.requests')
    requests.element.setAttribute('open', '')
    await requests.trigger('toggle')
    await flushPromises()
    expect(usePullRequestsStore().snapshot).toEqual(snapshot)
    expect(sync).not.toHaveBeenCalled()
    await requests.get('.commands button:last-child').trigger('click')
    expect(sync).toHaveBeenCalledOnce()
    useSettingsStore().values = { ...useSettingsStore().values, pluginSwitches: { 'pull-requests': 'off' } }
    await flushPromises()
    expect(wrapper.find('details.requests').exists()).toBe(false)
  })
  it('filtert nach einer Referenz und übergibt die Suchkriterien an Git, ohne auszuchecken', async () => {
    const { wrapper, api } = mountWithApp(GitControlCenter, { api: repository() })
    await flushPromises()
    expect(api.gitBar.history).toHaveBeenCalledWith(
      expect.objectContaining({ scope: expect.objectContaining({ ref: 'all' }) })
    )
    await wrapper.get('.filters select').setValue('refs/tags/v1')
    await flushPromises()
    await wrapper.get('[aria-label="Autor"]').setValue('Ada')
    await wrapper.get('.filters form:last-of-type').trigger('submit')
    await flushPromises()
    expect(api.gitBar.history).toHaveBeenLastCalledWith(
      expect.objectContaining({ scope: expect.objectContaining({ ref: 'refs/tags/v1', author: 'Ada' }) })
    )
    expect(api.gitActions.run).not.toHaveBeenCalled()
    expect(wrapper.get('header').text()).toContain('main')
  })
  it('zeigt den historischen Baum und die Zeilenherkunft aus demselben Commit', async () => {
    const api = repository()
    api.answer(contract.gitBar.inspect, (query) => ({
      ok: true,
      truncated: false,
      text: query.kind === 'tree' ? 'datei.txt\0' : 'Text'
    }))
    const { wrapper } = mountWithApp(GitControlCenter, { api })
    await flushPromises()
    await wrapper.get('[data-row]').trigger('click')
    await flushPromises()
    await wrapper.get('.inspector .commands button').trigger('click')
    await flushPromises()
    await wrapper.get('.paths button').trigger('click')
    await flushPromises()
    expect(api.gitBar.inspect).toHaveBeenLastCalledWith({ kind: 'file', path: 'datei.txt', hash })
    await wrapper.get('.toolbar [aria-pressed]').trigger('click')
    await flushPromises()
    expect(api.gitBar.inspect).toHaveBeenLastCalledWith({ kind: 'blame', path: 'datei.txt', hash })
  })
  it('öffnet die Seite aus der Leiste und blendet den Einstieg bei abgeschalteter Erweiterung aus', async () => {
    const api = repository()
    api.answer(contract.gitBar.stashes, () => ({ ok: true, stashes: [] }))
    api.answer(contract.gitBar.syncInfo, () => ({ ok: true, fetchedAt: null, remotes: ['origin'] }))
    const { wrapper } = mountWithApp(GitBar, { api })
    await flushPromises()
    expect(wrapper.get('.center-link').text()).toContain('Git-Kontrollzentrum')
    const settings = useSettingsStore()
    settings.values = { ...settings.values, pluginSwitches: { 'git-control-center': 'off' } }
    await flushPromises()
    expect(wrapper.find('.center-link').exists()).toBe(false)
    settings.values = { ...settings.values, pluginSwitches: {} }
    await flushPromises()
    await wrapper.get('.center-link').trigger('click')
    await flushPromises()
    expect(useViewStore().page).toBe('gitControlCenter')
  })
  it('trennt für denselben Pfad beide Vergleiche', async () => {
    const { wrapper, api } = mountWithApp(GitControlCenter, { api: repository() })
    await flushPromises()
    const files = wrapper.findAll('aside button[aria-pressed]')
    expect(files).toHaveLength(2)
    expect(files[0]!.text()).toContain('Vorgemerkt')
    expect(files[1]!.text()).toContain('Arbeitskopie')
    await files[0]!.trigger('click')
    expect(wrapper.text()).toContain('HEAD → Index')
    await files[1]!.trigger('click')
    expect(wrapper.text()).toContain('Index → Arbeitskopie')
    expect(api.gitBar.diff).toHaveBeenLastCalledWith({ kind: 'unstaged', path: 'app.ts', from: null })
  })
  it('liest nach einer Aktualisierung den gewählten Diff neu und schließt ihn, wenn die Änderung entfällt', async () => {
    const { wrapper, api } = mountWithApp(GitControlCenter, { api: repository() })
    await flushPromises()
    await wrapper.get('aside button').trigger('click')
    await flushPromises()
    const refresh = wrapper.get('header button:last-child')
    await refresh.trigger('click')
    await flushPromises()
    expect(api.gitBar.diff).toHaveBeenCalledTimes(2)
    api.answer(contract.gitBar.workingState, () => ({
      ok: true,
      head: hash,
      branch: 'main',
      upstream: null,
      changes: []
    }))
    await refresh.trigger('click')
    await flushPromises()
    expect(wrapper.find('.inspector .diff').exists()).toBe(false)
  })
  it('filtert lokal und öffnet Details ohne Branchwechsel', async () => {
    const { wrapper, api } = mountWithApp(GitControlCenter, { api: repository() })
    await flushPromises()
    const field = wrapper.get('input[type=search]')
    await field.setValue('unbekannt')
    expect(wrapper.text()).toContain('Keine Treffer')
    await field.setValue('ada')
    await wrapper.get('[data-row]').trigger('click')
    await flushPromises()
    expect(wrapper.text()).toContain('Beschreibung')
    await wrapper.get('.file-row').trigger('click')
    await flushPromises()
    expect(wrapper.text()).toContain('Leerer Baum → aaaaaaa')
    await field.setValue('unbekannt')
    expect(wrapper.text()).toContain('außerhalb des Filters')
    await wrapper.get('.inspector [role=status] button').trigger('click')
    expect(wrapper.get('[data-row]').attributes('aria-pressed')).toBe('true')
    expect(api.gitBar.history).toHaveBeenCalledTimes(1)
  })
  it('zeigt bei einem Lesefehler keinen sauberen Arbeitsordner', async () => {
    const api = repository()
    api.answer(contract.gitBar.workingState, () => ({ ok: false, reason: 'no-repo' }))
    const { wrapper } = mountWithApp(GitControlCenter, { api, language: 'en' })
    await flushPromises()
    expect(wrapper.get('[role=alert]').text()).toContain('Not a Git repository')
    expect(wrapper.get('[role=alert] button').text()).toBe('Try again')
    expect(wrapper.find('aside').exists()).toBe(false)
  })
})
