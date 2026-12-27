import { flushPromises } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { mountWithApp } from '@tests/unit/mount'
import { sid } from '@tests/fakes/session-id'
import { contract } from '@src/shared/contract'
import { settingDefaults } from '@src/shared/settings'
import type { Stash } from '@src/shared/git/stashes'
import { useGitBarStore } from '@src/renderer/src/stores/git-bar'
import { useEnvironmentStore } from '@src/renderer/src/stores/environment'
import { useSettingsStore } from '@src/renderer/src/stores/settings'
import { useViewStore } from '@src/renderer/src/stores/view'
import GitBar from '@src/renderer/src/components/git-bar/GitBar.vue'

vi.mock('@src/renderer/src/errors/report-error', () => ({ reportError: vi.fn() }))

const FOLDER = '/projekte/demo'
const HASH_A = 'a'.repeat(40)
const HASH_U = 'b'.repeat(40)

const stashesFixture: Stash[] = [
  {
    index: 0,
    hash: HASH_A,
    untracked: HASH_U,
    branch: 'feature/stashes',
    message: 'Halb fertig',
    time: 1_796_900_000_000
  }
]

let unmount: (() => void) | undefined
afterEach(() => {
  unmount?.()
  unmount = undefined
})

async function mountBarWithStashes(options: { stashes?: Stash[]; changes?: boolean } = {}) {
  const pinia = createPinia()
  setActivePinia(pinia)
  useEnvironmentStore().environment = { name: 'demo', path: FOLDER }
  const first = mountWithApp(GitBar, { pinia })
  const { api } = first
  first.wrapper.unmount()

  api.answer(contract.settings.all, () => ({
    ...settingDefaults(),
    gitBar: { [FOLDER]: { open: true, width: null, firstParent: false, collapsed: [] } }
  }))
  useSettingsStore().follow()
  api.answer(contract.gitBar.workingState, () => ({
    ok: true,
    head: HASH_A,
    branch: 'main',
    upstream: 'origin/main',
    changes:
      options.changes === false
        ? []
        : [
            {
              path: 'src/a.ts',
              from: null,
              change: 'modified',
              staging: 'unstaged',
              staged: null,
              unstaged: { added: 2, deleted: 1 }
            },
            { path: 'neu.txt', from: null, change: 'untracked', staging: 'unstaged', staged: null, unstaged: null }
          ]
  }))
  api.answer(contract.gitBar.history, () => ({ ok: true, line: [], more: false }))
  api.answer(contract.gitBar.stashes, () => ({ ok: true, stashes: options.stashes ?? stashesFixture }))
  api.answer(contract.gitBar.stashFiles, () => ({
    ok: true,
    files: [
      { path: 'src/a.ts', from: null, change: 'modified', added: 3, deleted: 1, untracked: false },
      { path: 'neu.txt', from: null, change: 'added', added: 5, deleted: 0, untracked: true }
    ],
    fileCount: 2
  }))
  api.answer(contract.gitActions.sessionsInFolder, () => [])
  api.answer(contract.gitActions.run, () => ({ ok: true }))

  const mounted = mountWithApp(GitBar, { pinia, api })
  unmount = () => mounted.wrapper.unmount()
  await flushPromises()
  return { wrapper: mounted.wrapper, api }
}

describe('GitStashes in der Git-Leiste (git-integration/10)', () => {
  it('aktualisiert nur die sichtbare Stash-Liste auch ohne Änderung im eigenen Checkout', async () => {
    vi.useFakeTimers({ toFake: ['setInterval', 'clearInterval'] })
    try {
      const { wrapper, api } = await mountBarWithStashes()
      await wrapper.get('.stash-row').trigger('click')
      await flushPromises()
      api.answer(contract.gitBar.stashes, () => ({ ok: true, stashes: [] }))
      await vi.advanceTimersByTimeAsync(5000)
      await flushPromises()
      expect(wrapper.find('.stash-row').exists()).toBe(false)
      const bar = useGitBarStore()
      bar.toggleSection('stashes')
      await flushPromises()
      const calls = api.gitBar.stashes.mock.calls.length
      await vi.advanceTimersByTimeAsync(5000)
      expect(api.gitBar.stashes).toHaveBeenCalledTimes(calls)
      bar.toggleSection('stashes')
      await flushPromises()
      expect(api.gitBar.stashes).toHaveBeenCalledTimes(calls + 1)
      unmount?.()
      unmount = undefined
      await vi.advanceTimersByTimeAsync(5000)
      expect(api.gitBar.stashes).toHaveBeenCalledTimes(calls + 1)
    } finally {
      vi.useRealTimers()
    }
  })

  it('sitzt zwischen Änderungen und Verlauf und listet Stashes mit Nachricht, Branch und Zeit (I15, I17)', async () => {
    const { wrapper } = await mountBarWithStashes()
    const sections = wrapper.findAll('section.git-section').map((section) => section.attributes('aria-label'))
    expect(sections).toEqual(['Änderungen', 'Stashes', 'Verlauf'])

    const row = wrapper.get('.stash-row')
    expect(row.text()).toContain('0')
    expect(row.text()).toContain('Halb fertig')
    expect(row.text()).toContain('feature/stashes')
    expect(row.find('time').exists()).toBe(true)
  })

  it('Klick auf Stash zeigt Dateien, Klick auf eine Datei öffnet ihren Diff im Feld (I15)', async () => {
    const { wrapper } = await mountBarWithStashes()
    await wrapper.get('.stash-row').trigger('click')
    await flushPromises()

    const details = wrapper.get('[aria-label="Stash 0"]')
    expect(details.text()).toContain('2 Dateien')
    const fileButtons = details.findAll('.file-row')
    expect(fileButtons).toHaveLength(2)

    // Zweite Datei ist untracked -> Diff kommt vom untracked-Commit.
    await fileButtons[1]!.trigger('click')
    await flushPromises()
    expect(useViewStore().panes[0]?.content).toEqual({
      kind: 'gitDiff',
      target: { kind: 'stash', index: 0, hash: HASH_U, path: 'neu.txt', from: null }
    })
  })

  it('Stash anlegen am Kopf von Änderungen nennt laufende Sessions (I4) und legt mit Nachricht an', async () => {
    const { wrapper, api } = await mountBarWithStashes()
    api.answer(contract.gitActions.sessionsInFolder, () => [
      { id: sid('s1'), title: 'Leiste bauen', status: 'running' }
    ])

    await wrapper.get('button[aria-label="Stash anlegen …"]').trigger('click')
    await flushPromises()

    const dialog = wrapper.get('.stash-create-dialog')
    expect(dialog.text()).toContain('2 Dateien')
    expect(dialog.text()).toContain('Nicht verfolgte Dateien kommen mit.')
    expect(dialog.text()).toContain('1 Session arbeitet in diesem Ordner: Leiste bauen')

    await dialog.get('input[type="text"]').setValue('Vor Branch-Wechsel')
    await dialog.get('form').trigger('submit')
    await flushPromises()

    expect(api.gitActions.run).toHaveBeenCalledWith({
      requestId: 1,
      action: { kind: 'stash-push', message: 'Vor Branch-Wechsel' }
    })
    expect(wrapper.find('.stash-create-dialog').exists()).toBe(false)
  })

  it.each([
    ['stash-pop', 1],
    ['stash-drop', 2]
  ] as const)('bindet %s an den gezeigten Stand', async (kind, index) => {
    const proof = 'a'.repeat(64)
    const { wrapper, api } = await mountBarWithStashes({ stashes: [{ ...stashesFixture[0]!, proof }] })
    await wrapper.get('.stash-row').trigger('click')
    await flushPromises()
    await wrapper.findAll('.stash-actions button')[index]!.trigger('click')
    await flushPromises()
    expect(api.gitActions.run.mock.calls[0]?.[0].action).toEqual({ kind, index: 0, hash: HASH_A, proof })
  })
  it('Anwenden zeigt Konflikt als Wort; Pop und Löschen ohne Nachweis können keine Aktion auslösen', async () => {
    const { wrapper, api } = await mountBarWithStashes()
    await wrapper.get('.stash-row').trigger('click')
    await flushPromises()

    api.answer(contract.gitActions.run, () => ({ ok: false, reason: 'conflict', gitMessage: 'CONFLICT in src/a.ts' }))
    const actionButtons = wrapper.findAll('.stash-actions button')
    await actionButtons[0]!.trigger('click')
    await flushPromises()

    expect(wrapper.get('.outcome').text()).toContain('Stash: Konflikte')
    expect(wrapper.get('.outcome').text()).toContain('CONFLICT in src/a.ts')

    expect(wrapper.text()).toContain('Stash konnte nicht überprüft werden')
    for (const button of actionButtons.slice(1)) {
      expect(button.attributes('disabled')).toBeDefined()
      await button.trigger('click')
    }
    expect(api.gitActions.run).toHaveBeenCalledOnce()
  })
})
