import { flushPromises } from '@vue/test-utils'
import { afterEach, it, expect } from 'vitest'
import { ticket } from '@tests/unit/builders'
import { mountWithApp } from '@tests/unit/mount'
import { createFakeApi } from '@tests/unit/fake-api'
import { git } from '@src/shared/contract/git'
import { diffLinesOf } from '@src/shared/git/diff-lines'
import { useWorktreesStore } from '@src/renderer/src/stores/worktrees'
import TicketChanges from '@src/renderer/src/components/git-bar/TicketChanges.vue'

let close: () => void
afterEach(() => close?.())
const tree = {
  path: '/a',
  since: 10,
  branch: 'a',
  base: 'main',
  owner: { kind: 'ticket', feature: 'alpha', number: '01' },
  state: null
} as const
function show() {
  const api = createFakeApi()
  api.answer(git.worktreeDetails, ({ path }) => ({
    ok: true,
    locked: false,
    head: 'abc',
    ahead: 1,
    behind: 0,
    commits: [],
    files: [{ path: path?.slice(1) ?? 'x', from: null, added: 3, deleted: 2, change: 'added' }],
    fileCount: 1,
    uncommitted: [{ path: 'offen', change: 'modified', from: null, staging: 'unstaged' }]
  }))
  api.answer(git.reviewDiff, () => diffLinesOf('@@ -1 +1 @@\n-alt\n+neu\n'))
  api.answer(git.worktreeText, () => ({ text: 'neu' }))
  const { wrapper } = mountWithApp(TicketChanges, { api, props: { ticket: ticket() } })
  close = () => wrapper.unmount()
  return { wrapper, api, store: useWorktreesStore() }
}
it('verwirft eine verspätete Antwort beim Wechsel der Quelle', async () => {
  const { wrapper, store, api } = show()
  let release!: (value: { ok: false; reason: 'git' }) => void
  api.git.worktreeDetails.mockImplementationOnce(
    () =>
      new Promise((resolve) => {
        release = resolve
      })
  )
  store.worktrees = [tree, { ...tree, path: '/b', since: 20 }]
  await flushPromises()
  await wrapper.get('select').setValue('/a')
  await wrapper.get('select').setValue('/b')
  await flushPromises()
  release({ ok: false, reason: 'git' })
  await flushPromises()
  expect(wrapper.text()).toContain('2 Dateien, +4 −3')
  expect(api.git.reviewDiff).not.toHaveBeenCalledWith(expect.objectContaining({ path: '/a' }))
})
it('behält offene Dateien bei unvollständiger Summe erreichbar und zeigt keinen Nullstand', async () => {
  const { wrapper, store, api } = show()
  api.answer(git.reviewDiff, () => ({ reason: 'binary' }))
  store.worktrees = [tree]
  await flushPromises()
  expect(wrapper.text()).toContain('Änderungen nicht vollständig ermittelbar')
  expect(wrapper.text()).toContain('offen')
  expect(wrapper.text()).not.toContain('+0')
})
it('liest ohne Worktree oder Basis keinen Diff', async () => {
  const { wrapper, store, api } = show()
  expect(wrapper.text()).toContain('Kein Worktree')
  store.worktrees = [{ ...tree, base: null }]
  await flushPromises()
  expect(wrapper.text()).toContain('Basis unbekannt')
  expect(api.git.worktreeDetails).not.toHaveBeenCalled()
  expect(api.git.reviewDiff).not.toHaveBeenCalled()
})
it('liest bei zwei Worktrees ausschließlich die gewählte Quelle und erneuert sie bei Änderungen', async () => {
  const { wrapper, store, api } = show()
  const recent = { ...tree, path: '/b', since: 30 }
  store.worktrees = [tree, recent]
  await flushPromises()
  expect(wrapper.findAll('option').map((o) => o.attributes('value'))).toEqual(['', '/b', '/a'])
  expect(api.git.worktreeDetails).not.toHaveBeenCalled()
  await wrapper.get('select').setValue('/a')
  await flushPromises()
  expect(api.git.worktreeDetails).toHaveBeenCalledExactlyOnceWith({ path: '/a' })
  expect(wrapper.text()).toContain('2 Dateien, +4 −3')
  expect(wrapper.text()).toContain('Datei 1 von 2')
  expect(api.git.reviewDiff).not.toHaveBeenCalledWith(expect.objectContaining({ path: '/b' }))
  store.worktrees = [{ ...tree, head: 'neu' }, recent]
  await flushPromises()
  expect(api.git.worktreeDetails).toHaveBeenCalledTimes(2)
})
