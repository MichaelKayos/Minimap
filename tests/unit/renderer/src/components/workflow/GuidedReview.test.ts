import { afterEach, it, expect, vi } from 'vitest'
import { flushPromises } from '@vue/test-utils'
import { createFakeApi } from '@tests/unit/fake-api'
import { mountWithApp } from '@tests/unit/mount'
import { workflow } from '@src/shared/contract/workflow'
import { git } from '@src/shared/contract/git'
import { useWorktreesStore } from '@src/renderer/src/stores/worktrees'
import { useWorkflowNavigationStore } from '@src/renderer/src/stores/workflow-navigation'
import type { ReviewNote } from '@src/shared/workflow/review-notes'
import ReviewPage from '@src/renderer/src/components/workflow/ReviewPage.vue'
import { ticket, openBoard } from './workflow-fixture'

let close: () => void
afterEach(() => close?.())
async function show(n = 1, available = true, opaque = false, artifacts = false) {
  const api = createFakeApi()
  const item = ticket('02', {
    stage: 'verify',
    description: 'Quelle `a.ts`',
    criteria: Array.from({ length: n }, (_, i) => ({ label: 'Punkt ' + (i + 1), checked: true }))
  })
  const original = {
    format: 1 as const,
    hash: 'v1',
    startedAt: 1,
    commit: 'a',
    path: item.path,
    title: 'Karte',
    description: item.description,
    criteria: [],
    sections: [],
    sources: []
  }
  api.answer(workflow.assignment, () => ({ original, current: original }))
  const notes: ReviewNote[] = []
  api.answer(workflow.reviewNotes, () => ({ notes, journal: [] }))
  api.answer(workflow.changeReviewNotes, ({ change }) => {
    if (change.kind === 'create') notes.push({ ...change.note, id: crypto.randomUUID(), version: 1, status: 'open' })
    if (change.kind === 'withdraw') notes.find((note) => note.id === change.id)!.kind = 'note'
    return { notes, journal: [] }
  })
  let head = 'a'.repeat(40)
  api.answer(git.worktreeDetails, () => ({
    ok: true,
    locked: false,
    head,
    ahead: 1,
    behind: 0,
    commits: [],
    files: [{ path: 'a.ts', change: 'added', from: null, added: 1, deleted: 0 }],
    fileCount: 1,
    uncommitted: artifacts
      ? [
          { path: item.path, change: 'modified', staging: 'unstaged', from: null },
          { path: '.scratch/alpha/issues/assets/', change: 'untracked', staging: 'unstaged', from: null }
        ]
      : opaque
        ? [{ path: 'a.ts', change: 'modified', staging: 'unstaged', from: null }]
        : []
  }))
  api.answer(git.reviewDiff, () => ({ stamp: head.padEnd(64, 'a'), hunks: [], binary: false }))
  if (opaque || artifacts) api.answer(git.reviewDiff, () => ({ reason: 'binary' }))
  api.answer(git.worktreeText, () => ({ text: 'x' }))
  api.answer(git.fileReview, () => null)
  api.answer(git.saveFileReview, () => true)
  const { wrapper: w } = mountWithApp(ReviewPage, { api, attach: true })
  close = () => w.unmount()
  openBoard({ tickets: [item] })
  const store = useWorktreesStore()
  const tree = {
    path: '/wt',
    owner: { kind: 'ticket', feature: 'alpha', number: '02' },
    base: 'main',
    branch: 'x',
    since: 1,
    state: null
  } as const
  if (available) store.worktrees = [tree]
  useWorkflowNavigationStore().openReview(item.path)
  await flushPromises()
  const click = async (selector: string) => {
    await w.get(selector).trigger('click')
    await flushPromises()
  }
  await click('.guide-link')
  return {
    w,
    click,
    api,
    notes,
    change: async () => {
      head = 'b'.repeat(40)
      store.worktrees = [{ ...tree }]
      await flushPromises()
    }
  }
}
it('führt neun manuelle Urteile zur Entscheidung und zählt denselben Stand im Dialog und in den Details', async () => {
  const { w, click, api, change } = await show(9)
  for (let i = 1; i <= 9; i++) {
    expect(w.get('.guide-position').text()).toContain('Punkt ' + i + ' von 9')
    await click('.fulfil')
  }
  expect(w.get('.guide-summary').text()).toContain('9 von 9')
  expect(w.get('.guide-next').attributes('disabled')).toBeDefined()
  await click('.guide-prev')
  expect(w.get('.guide-position').text()).toContain('Punkt 9 von 9')
  await click('.finish-point')
  await click('.accept-ticket')
  expect(w.get('.decision-body').text()).toContain('9 von 9')
  expect(w.get('.decision-body').text()).not.toContain('ohne Beleg')
  await click('.cancel-decision')
  await click('.guide-details')
  expect(w.get('.review-meta').text()).toContain('9 nachgewiesen')
  expect(api.workflow.decide).not.toHaveBeenCalled()
  await change()
  expect(w.get('.review-meta').text()).toContain('0 nachgewiesen')
})
it('bewahrt den Punkt über Pause, Diff, Details und Tastaturnavigation', async () => {
  const { w, click } = await show(2)
  await w.get('.guided').trigger('keydown', { key: 'j' })
  expect(w.get('.guide-position').text()).toContain('Punkt 2 von 2')
  await click('.guide-diff')
  // Die Änderungen des Tickets lädt die Erweiterung Git erst beim Zeigen (`panes`, architecture/134).
  await vi.dynamicImportSettled()
  await flushPromises()
  expect(w.find('.guided .ticket-changes').exists()).toBe(true)
  await click('.guide-link')
  expect(w.get('.guided').attributes('inert')).toBeDefined()
  await click('.guide-link')
  await w.get('.guided').trigger('keydown', { key: 'Escape' })
  expect(w.find('.guided .ticket-changes').exists()).toBe(false)
  await click('.guide-details')
  await click('.guide-link')
  expect(w.get('.guide-position').text()).toContain('Punkt 2 von 2')
  await click('.defer')
  expect(w.get('.guide-summary').text()).toContain('Zurückgestellt')
  expect(w.get('.review-meta').text()).toContain('0 nachgewiesen')
})
it('bewahrt beim Zurücknehmen einer Beanstandung die Notiz und erreicht auch den Einzelpunkt wieder', async () => {
  const { w, click, notes } = await show()
  expect(w.get('.guide-next').attributes('disabled')).toBeDefined()
  await click('.object-point')
  await w.get('.observation').setValue('Falsche Farbe')
  await click('.save-objection')
  expect(w.get('.guide-summary').text()).toContain('Beanstandet')
  await click('.guide-prev')
  await click('.withdraw-point')
  expect(notes).toMatchObject([{ kind: 'note', text: 'Falsche Farbe' }])
  expect(w.find('.fulfil').exists()).toBe(true)
  await click('.defer')
  await click('.return-ticket')
  expect(w.get('.choice-list').text()).toContain('Falsche Farbe')
  expect(w.get('.handoff-preview').text()).not.toContain('Falsche Farbe')
  await click('.cancel-decision')
})
it('nennt ohne Worktree die offenen Kriterien und bestätigt sie nicht', async () => {
  const { w, click } = await show(3, false)
  expect(w.get('.guided').text()).toContain('Kein Worktree')
  expect(w.get('.guide-position').text()).toContain('Prüfstand klären')
  expect(w.get('.guided').text()).toContain('3 Kriterien offen')
  expect(w.find('.meter').exists()).toBe(false)
  await click('.finish-point')
  expect(w.get('.guide-summary').text()).toContain('0 von 3 nachgewiesen')
  const rows = w.findAll('.inspect-criterion')
  expect(rows).toHaveLength(3)
  await rows[1]!.trigger('click')
  await flushPromises()
  expect(document.activeElement).toBe(w.get('[data-criterion="1"]').element)
  expect(w.find('.fulfil').exists()).toBe(false)
})

it('behält den abgelegten Beleg nach Abbruch der Rückgabe, ohne ein Urteil zu erzeugen', async () => {
  const { w, api, click } = await show()
  const replies = {
    entries: [
      {
        pointId: 'criterion:0',
        revision: 'a'.repeat(40) + ':h02',
        target: 'point' as const,
        anchorKey: 'Eins',
        text: 'Beobachtung',
        files: []
      }
    ]
  }
  api.answer(workflow.changePointEvidence, () => replies)
  api.answer(workflow.pointEvidence, () => replies)
  await w.get('.point-evidence textarea').setValue('Beobachtung')
  await click('.save-evidence')
  await click('.defer')
  await click('.return-ticket')
  await click('.cancel-decision')
  await click('.guide-prev')
  expect(w.get<HTMLTextAreaElement>('.point-evidence textarea').element.value).toBe('Beobachtung')
  expect(w.get('.review-meta').text()).toContain('0 nachgewiesen')
  expect(api.workflow.decide).not.toHaveBeenCalled()
  expect(api.workflow.changePointEvidence).toHaveBeenCalledOnce()
})

it('gibt manuelle Urteile außerhalb der Auswahl mit und erhält den Text bei Standkonflikt', async () => {
  const { api, w, click } = await show()
  await click('.fulfil')
  await click('.return-ticket')
  await w.get('.rework-task').setValue('Korrektur')
  api.workflow.decide.mockResolvedValue({
    write: { kind: 'refused', reason: 'gone' },
    handedOff: false,
    revisionChanged: true
  })
  await w.get('dialog form').trigger('submit')
  await flushPromises()
  expect(api.workflow.decide).toHaveBeenCalledWith(expect.objectContaining({ confirmed: [0] }))
  expect(w.get('.decision-body').text()).toContain('Prüfstand geändert')
  expect((w.get('.rework-task').element as HTMLTextAreaElement).value).toBe('Korrektur')
})

it('nennt eine noch nicht zugestellte Frage im Prüfchat statt einer Notizänderung', async () => {
  const { api, w, click } = await show()
  await click('.fulfil')
  await click('.return-ticket')
  await w.get('.rework-task').setValue('Korrektur')
  api.workflow.decide.mockResolvedValue({
    write: { kind: 'refused', reason: 'gone' },
    handedOff: false,
    chatPending: true
  })
  await w.get('dialog form').trigger('submit')
  await flushPromises()
  expect(w.get('.decision-body').text()).toContain('Frage im Prüfchat nicht zugestellt')
  expect(w.get('.decision-body').text()).not.toContain('Notizen inzwischen geändert')
})

it('warnt bei offenen Binärdateien und behandelt den Teilvergleich nicht als Inhaltsnachweis', async () => {
  const { w, click } = await show(1, true, true)
  await click('.guide-details')
  await click('.accept-ticket')
  expect(w.get('.decision-body').text()).toContain('Offene Dateiinhalte nur teilweise verglichen')
})

it('behandelt Urteil und Belegordner im Worktree nicht als offenen Teilvergleich', async () => {
  const { w, click } = await show(1, true, false, true)
  await click('.guide-details')
  await click('.accept-ticket')
  expect(w.get('.decision-body').text()).not.toContain('nicht alle offenen Dateiinhalte vergleichen')
})
