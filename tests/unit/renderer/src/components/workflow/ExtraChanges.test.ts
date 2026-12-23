import { afterEach, it, expect, vi } from 'vitest'
import { flushPromises } from '@vue/test-utils'
import { createFakeApi } from '@tests/unit/fake-api'
import { mountWithApp } from '@tests/unit/mount'
import { workflow } from '@src/shared/contract/workflow'
import { git } from '@src/shared/contract/git'
import { useWorktreesStore } from '@src/renderer/src/stores/worktrees'
import TicketReview from '@src/renderer/src/components/workflow/TicketReview.vue'
import { ticket } from './workflow-fixture'
import type { ExtraChoice } from '@src/shared/workflow/extra-changes'
let close: () => void
afterEach(() => close?.())
async function setup(unreadable = false) {
  const api = createFakeApi()
  const item = ticket('02', { comments: '- Zusatzänderung: package.json · Parser benötigt\n- Vorschlag: Aufräumen' })
  const original = {
    format: 1 as const,
    hash: 'v1',
    startedAt: 1,
    commit: 'a',
    path: item.path,
    title: 'Karte',
    description: '`src/a.ts`',
    criteria: [],
    sections: [],
    sources: []
  }
  api.answer(workflow.assignment, () => ({ original, current: original }))
  api.answer(workflow.reviewNotes, () => ({ notes: [], journal: [] }))
  api.answer(workflow.independentReview, () => ({ enabled: false, head: null, state: 'idle', report: null }))
  const files = ['src/a.ts', 'package.json', 'package-lock.json'].map((path) => ({
    path,
    from: null,
    added: 1,
    deleted: 0,
    change: 'added' as const
  }))
  let stamp = 'a'.repeat(64)
  api.answer(git.worktreeDetails, () => ({
    ok: true,
    locked: false,
    head: 'abc',
    ahead: 1,
    behind: 0,
    commits: [],
    files,
    fileCount: 3,
    uncommitted: []
  }))
  api.answer(git.reviewDiff, () => ({ stamp, hunks: [], binary: false }))
  api.answer(git.worktreeText, () => ({ text: 'x' }))
  api.answer(git.fileReview, () => null)
  api.answer(git.saveFileReview, () => true)
  let stored: ExtraChoice[] = []
  api.answer(workflow.extraChoices, () => (unreadable ? { reason: 'unavailable' as const } : stored))
  api.answer(workflow.chooseExtra, ({ choice }) => {
    stored = [choice]
    return true
  })
  const tree = {
    path: '/wt',
    owner: { kind: 'ticket', feature: 'alpha', number: '02' },
    base: 'main',
    branch: 'x',
    since: 1,
    state: null
  } as const
  const { wrapper: w } = mountWithApp(TicketReview, { api, props: { ticket: item } })
  close = () => w.unmount()
  const store = useWorktreesStore()
  store.worktrees = [tree]
  await flushPromises()
  return {
    w,
    api,
    update: async (next: string) => {
      stamp = next.repeat(64)
      store.worktrees = [{ ...tree }]
      await flushPromises()
    }
  }
}
it('nennt die Begründung und die fehlende Antwort, lässt Vorschläge zu und springt in den richtigen Diff', async () => {
  const { w, api } = await setup()
  expect(w.get('.finding').text()).toContain('Ohne Zuordnung')
  expect(w.get('.extra-changes').text()).toContain('Parser benötigt')
  expect(w.get('.extra-changes').text()).toContain('Begründung fehlt')
  expect(w.get('.suggestions').attributes('open')).toBeUndefined()
  expect(api.workflow.chooseExtra).not.toHaveBeenCalled()
  await w.get('.extra-diff').trigger('click')
  // Die Änderungen des Tickets lädt die Erweiterung Git erst beim Zeigen (`panes`, architecture/134).
  await vi.dynamicImportSettled()
  await flushPromises()
  expect(w.get('.review .title').text()).toBe('package.json')
  await w.get('.diff-pane > button').trigger('click')
  expect(w.find('.extra-changes').exists()).toBe(true)
})
it('trennt die Zustimmung von der Dateiannahme und öffnet eine geänderte Fassung erneut', async () => {
  const { w, api, update } = await setup()
  await w.get('.allow-extra').trigger('click')
  await flushPromises()
  expect(api.git.saveFileReview).not.toHaveBeenCalled()
  expect(w.findAll('.allow-extra')).toHaveLength(1)
  await update('a')
  expect(w.findAll('.allow-extra')).toHaveLength(1)
  await update('b')
  expect(w.findAll('.allow-extra')).toHaveLength(2)
})
it('meldet nicht lesbare Entscheidungen statt sie als offen zu zeigen', async () => {
  const { w } = await setup(true)
  expect(w.get('.extra-changes [role=alert]').text()).toBe('Entscheidung nicht verfügbar')
})
