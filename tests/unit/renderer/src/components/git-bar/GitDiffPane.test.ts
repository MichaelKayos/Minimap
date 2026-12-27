import { flushPromises } from '@vue/test-utils'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { createFakeApi } from '@tests/unit/fake-api'
import { mountWithApp } from '@tests/unit/mount'
import { contract } from '@src/shared/contract'
import type { PaneId } from '@src/shared/pane'
import GitDiffPane from '@src/renderer/src/components/git-bar/GitDiffPane.vue'

vi.mock('@src/renderer/src/errors/report-error', () => ({ reportError: vi.fn() }))

const HASH = 'f'.repeat(40)
let unmount: (() => void) | undefined
afterEach(() => unmount?.())

async function mountDiff(answer: Parameters<ReturnType<typeof createFakeApi>['answer']>[1]) {
  const api = createFakeApi()
  api.answer(contract.gitBar.diff, answer as never)
  const { wrapper } = mountWithApp(GitDiffPane, {
    api,
    props: { pane: 'p1' as PaneId, target: { kind: 'commit', hash: HASH, path: 'docs/karte.md', from: null } },
    stubs: { PaneActions: true }
  })
  unmount = () => wrapper.unmount()
  await flushPromises()
  return { wrapper, api }
}

describe('GitDiffPane (git/06, git-integration I20)', () => {
  it('hinzugefügt grün mit ＋, entfernt rot mit −, mit Nummern alt und neu', async () => {
    const { wrapper, api } = await mountDiff(() => ({
      ok: true,
      patch: 'diff --git a/x b/x\n@@ -1,2 +1,2 @@\n eins\n-zwei\n+ZWEI\n',
      truncated: false
    }))
    expect(api.gitBar.diff).toHaveBeenCalledWith({ kind: 'commit', hash: HASH, path: 'docs/karte.md', from: null })
    expect(wrapper.get('.title').text()).toBe('karte.md')
    expect(wrapper.get('.facts').text()).toContain('docs')
    expect(wrapper.get('.facts').text()).toContain('fffffff')
    expect(wrapper.get('.facts').text()).toContain('+1 −1')
    const added = wrapper.get('tr.added')
    expect(added.findAll('td').map((cell) => cell.text())).toEqual(['', '2', '＋hinzugefügt', 'ZWEI'])
    expect(
      wrapper
        .get('tr.removed')
        .findAll('td')
        .map((cell) => cell.text())
    ).toEqual(['2', '', '−entfernt', 'zwei'])
    expect(
      wrapper
        .get('tr.context')
        .findAll('td')
        .map((cell) => cell.text())
    ).toEqual(['1', '1', '', 'eins'])
  })

  it('sagt binär, leer, gekürzt und Fehler als Wort', async () => {
    expect(
      (
        await mountDiff(() => ({ ok: true, patch: 'Binary files a/x and b/x differ\n', truncated: false }))
      ).wrapper.text()
    ).toContain('Binäre Datei')
    unmount?.()
    expect((await mountDiff(() => ({ ok: true, patch: '', truncated: false }))).wrapper.text()).toContain(
      'Keine Änderung'
    )
    unmount?.()
    expect(
      (await mountDiff(() => ({ ok: true, patch: '@@ -1 +1 @@\n+a\n', truncated: true }))).wrapper.text()
    ).toContain('gekürzt')
    unmount?.()
    expect((await mountDiff(() => ({ ok: false, reason: 'missing' }))).wrapper.text()).toContain('Kein Git gefunden')
  })

  it('zeigt für eine Datei aus einem Stash stash@{n} als Herkunft (git-integration/10)', async () => {
    const api = createFakeApi()
    api.answer(contract.gitBar.diff, () => ({
      ok: true,
      patch: 'diff --git a/a.ts b/a.ts\n@@ -1 +1 @@\n-alt\n+neu\n',
      truncated: false
    }))
    const { wrapper } = mountWithApp(GitDiffPane, {
      api,
      props: { pane: 'p1' as PaneId, target: { kind: 'stash', index: 2, hash: HASH, path: 'src/a.ts', from: null } },
      stubs: { PaneActions: true }
    })
    unmount = () => wrapper.unmount()
    await flushPromises()
    expect(wrapper.get('.facts').text()).toContain('stash@{2}')
  })
})
