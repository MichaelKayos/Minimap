import { flushPromises } from '@vue/test-utils'
import { afterEach, expect, it } from 'vitest'
import { createFakeApi } from '@tests/unit/fake-api'
import { mountWithApp } from '@tests/unit/mount'
import { git } from '@src/shared/contract/git'
import { diffLinesOf } from '@src/shared/git/diff-lines'
import WorktreeReview from '@src/renderer/src/components/git-bar/WorktreeReview.vue'

let close: () => void
afterEach(() => close?.())
async function show(language: 'de' | 'en' = 'de', overlap = false) {
  const api = createFakeApi()
  const files = ['a', 'b', 'c'].map((path, i) => ({
    path,
    from: null,
    added: 1,
    deleted: 1,
    change: i === 2 ? ('deleted' as const) : ('modified' as const)
  }))
  api.answer(git.worktreeDetails, () => ({
    ok: true,
    files,
    head: 'aaaaaaa',
    fileCount: 3,
    uncommitted: overlap ? [{ path: 'a', from: null, change: 'modified', staging: 'unstaged' }] : [],
    locked: false,
    ahead: 1,
    behind: 0,
    commits: []
  }))
  api.answer(git.reviewDiff, ({ file }) =>
    file === 'c' ? { reason: 'binary' } : diffLinesOf('@@ -3 +3 @@\n-alt\n+neu\n')
  )
  api.answer(git.worktreeText, ({ file }) => ({ text: file + '\nzwei\nneu\n' }))
  const { wrapper } = mountWithApp(WorktreeReview, { attach: true, api, language, props: { worktree: '/wt' } })
  close = () => wrapper.unmount()
  await flushPromises()
  return wrapper
}
it('nennt beide Zeilennummern und öffnet unveränderte Zeilen', async () => {
  const w = await show()
  expect(w.text()).toContain('Datei 1 von 3')
  expect(w.get('.removed .number').attributes('aria-label')).toBe('Alte Zeile 3')
  expect(w.get('.added .number:nth-child(2)').attributes('aria-label')).toBe('Neue Zeile 3')
  expect(w.get('.gap').text()).toContain('2 Zeilen')
  await w.get('.gap button').trigger('click')
  expect(w.get('tr.context .text').text()).toBe('a')
})
it('behält Ansicht und Navigationsfokus und sperrt die gelöschte Datei', async () => {
  const w = await show('en')
  await w.get('.file-mode').trigger('click')
  await w.get('.next').trigger('click')
  await flushPromises()
  expect(w.get('pre').text()).toContain('b')
  await w.get('.navigation').trigger('keydown', { altKey: true, key: 'ArrowDown' })
  await flushPromises()
  expect(w.text()).toContain('File 3 of 3')
  expect(w.text()).toContain('Binary file')
  expect(w.get('.file-mode').attributes('disabled')).toBeDefined()
  expect(w.get('.navigation').element.contains(document.activeElement)).toBe(true)
  await w.get('.navigation').trigger('keydown', { altKey: true, key: 'ArrowUp' })
  await flushPromises()
  expect(w.get('pre').text()).toContain('b')
})

it('mischt offene Änderungen nicht in unveränderte Zeilen des Commits', async () => {
  const w = await show('de', true)
  expect(w.find('.gap').exists()).toBe(false)
  await w.get('.file-mode').trigger('click')
  expect(w.get('.facts').text()).toContain('Arbeitsordner')
  expect(w.get('pre').text()).toContain('zwei')
})
