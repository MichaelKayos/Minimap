import { flushPromises } from '@vue/test-utils'
import { afterEach, it, expect } from 'vitest'
import { mountWithApp } from '@tests/unit/mount'
import { createFakeApi } from '@tests/unit/fake-api'
import { git } from '@src/shared/contract/git'
import { useWorktreesStore } from '@src/renderer/src/stores/worktrees'
import { workflow } from '@src/shared/contract/workflow'
import { workflowRuns } from '@src/shared/contract/workflow-runs'
import { studioCheck } from '@src/shared/contract/studio-check'
import { readCheckPlan } from '@src/shared/workflow/check-plan'
import { sessionIdFrom } from '@src/shared/brands'
import { openBoard, ticket } from './workflow-fixture'
import { useWorkflowNavigationStore } from '@src/renderer/src/stores/workflow-navigation'
import { useViewStore } from '@src/renderer/src/stores/view'
import TicketReview from '@src/renderer/src/components/workflow/TicketReview.vue'
import TicketDetails from '@src/renderer/src/components/workflow/TicketDetails.vue'
import ReviewPage from '@src/renderer/src/components/workflow/ReviewPage.vue'

const item = ticket('02', {
  stage: 'verify',
  description: 'Daten abrufen',
  comments: '- 2026-12-15, Review: zurückgeben — Fehler',
  criteria: [
    { label: 'Suche', checked: false },
    {
      label: 'Filter',
      checked: true,
      evidence: [{ kind: 'test', source: 'implementer', text: 'Filtertest', commit: 'abcd' }]
    }
  ]
})
let close: () => void
afterEach(() => close?.())
function setup() {
  const api = createFakeApi()
  api.answer(workflow.independentReview, () => ({ enabled: false, head: null, state: 'idle', report: null }))
  const original = {
    format: 1 as const,
    path: item.path,
    hash: 'old',
    startedAt: 10,
    title: item.title,
    description: item.description,
    commit: 'abcd',
    criteria: ['Suche', 'Filter', 'Druck'],
    sections: [{ heading: 'Design', body: 'Liste' }],
    sources: [{ path: 'demo.html', text: 'Entwurf', hash: 'abc' }]
  }
  api.answer(workflow.assignment, () => ({ original, current: { ...original, criteria: ['Suche', 'Filter'] } }))
  return api
}
it('zeigt den unabhängigen Prüfstand und aktiviert die Option ausdrücklich für den Ordner', async () => {
  const api = setup()
  let enabled = false
  const head = 'b'.repeat(40)
  api.answer(workflow.independentReview, () => ({
    enabled,
    head,
    state: 'incomplete',
    report: {
      sessionId: sessionIdFrom('00000000-0000-4000-8000-000000000001')!,
      revision: 'a'.repeat(64),
      observations: ['Dialog sichtbar'],
      unchecked: ['Fokus'],
      verdict: { date: '2026-12-15', verdict: 'accept', reason: 'Gut' }
    }
  }))
  api.answer(workflow.setIndependentReview, (on) => {
    enabled = on
    return { enabled: on }
  })
  const { wrapper } = mountWithApp(TicketReview, { api, props: { ticket: item } })
  close = () => wrapper.unmount()
  await flushPromises()
  const section = wrapper.get('.independent-review')
  expect(section.text()).toContain('Dialog sichtbar')
  expect(section.text()).toContain('Fokus')
  expect(section.text()).toContain('bbbbbbbb')
  expect(section.text()).not.toContain('Abnehmen')
  expect(enabled).toBe(false)
  await section.get('input').setValue(true)
  await flushPromises()
  expect(enabled).toBe(true)
})

it('zeigt Abweichungen vor weiteren Befunden und fokussiert den Auftragsvergleich', async () => {
  const { wrapper } = mountWithApp(TicketReview, { attach: true, api: setup(), props: { ticket: item } })
  close = () => wrapper.unmount()
  await flushPromises()
  expect(wrapper.text()).toContain('Daten abrufen')
  expect(wrapper.text()).toContain('Filtertest')
  expect(wrapper.text()).toContain('Offen')
  expect(wrapper.get('.verdict').attributes('title')).toContain('2026-12-15')
  expect(wrapper.findAll('.primary')).toHaveLength(1)
  expect(wrapper.get('.primary').text()).toContain('Auftrag vergleichen')
  await wrapper.get('.primary').trigger('click')
  expect(document.activeElement).toBe(wrapper.get('.original summary').element)
  expect(wrapper.get('.original').text()).toContain('Druck')
  expect(wrapper.get('.original').text()).toContain('demo.html')
  expect(wrapper.get('.original').text()).toContain('Liste')
  expect(wrapper.find('header button').exists()).toBe(false)
  await wrapper.get('.changes-tab').trigger('click')
  expect(wrapper.text()).toContain('Kein Worktree')
})
it('trennt bestätigte Kriterien von der Dateiannahme und öffnet die zuletzt gelesene Datei', async () => {
  const api = setup()
  const head = 'abcd'.repeat(10)
  const file = { path: 'a.ts', source: 'committed' as const, stamp: 'c'.repeat(64) }
  api.answer(git.worktreeDetails, () => ({
    ok: true,
    locked: false,
    head,
    ahead: 1,
    behind: 0,
    commits: [],
    files: [{ path: file.path, from: null, added: 3, deleted: 1, change: 'modified' }],
    fileCount: 1,
    uncommitted: []
  }))
  api.answer(git.fileReview, () => ({
    accepted: [file],
    position: { ...file, scroll: 0, fileMode: false, query: '', filter: 'all', group: 'file' }
  }))
  api.answer(git.reviewDiff, () => ({ stamp: file.stamp, hunks: [], binary: false }))
  api.answer(git.worktreeText, () => ({ text: 'A' }))
  api.answer(git.saveFileReview, () => true)
  const verified = { label: 'Geprüft', checked: true }
  const options = {
    checks: new Map([[verified, [{ source: 'human' as const, outcome: 'passed' as const, text: 'ok', commit: head }]]])
  }
  const current = { ...item, criteria: [...item.criteria, verified] }
  const { wrapper } = mountWithApp(TicketReview, { api, props: { ticket: current, options } })
  close = () => wrapper.unmount()
  useWorktreesStore().worktrees = [
    {
      path: '/w',
      owner: { kind: 'ticket', feature: 'alpha', number: '02' },
      base: 'main',
      branch: 'neu',
      state: null,
      since: 10
    }
  ]
  await flushPromises()
  expect(wrapper.text()).toContain('1 nachgewiesen, 1 gemeldet, 1 Klärungsbedarf')
  expect(wrapper.get('.proofs').attributes('open')).toBeUndefined()
  expect(wrapper.text()).toContain('1 von 1 akzeptiert')
  expect(wrapper.get('.changes-tab').text()).toContain('1 Datei, +3 −1')
  await wrapper.get('details button').trigger('click')
  await flushPromises()
  expect(wrapper.text()).toContain(file.path)
})
it('vergleicht frühere Stände, wiederholt nur den festen Plan und zeigt die fehlende Freigabe', async () => {
  const api = setup()
  const head = 'a'.repeat(40)
  const seen: string[] = []
  api.answer(git.worktreeDetails, () => ({
    ok: true,
    locked: false,
    head,
    ahead: 1,
    behind: 0,
    commits: [],
    files: [],
    fileCount: 0,
    uncommitted: []
  }))
  api.answer(git.fileReview, () => null)
  api.answer(workflowRuns.repeat, (input) => {
    seen.push(input.id + '@' + input.version)
    return { reason: 'denied' }
  })
  api.answer(workflowRuns.list, () => ({ items: [] }))
  const row = { ...item.criteria[1]!, plan: readCheckPlan('standard · Erwartung · workflow:dialog@v1')! }
  const current = { ...item, hash: 'ticket', criteria: [row] }
  const { wrapper } = mountWithApp(TicketReview, { api, props: { ticket: current } })
  close = () => wrapper.unmount()
  useWorktreesStore().worktrees = [
    {
      path: '/w',
      owner: { kind: 'ticket', feature: 'alpha', number: '02' },
      base: 'main',
      branch: 'neu',
      state: null,
      since: 10
    }
  ]
  await flushPromises()
  const compare = wrapper.findAll('button').find((button) => button.text() === 'Stand vergleichen')!
  await compare.trigger('click')
  const panel = wrapper.get('.repeat-comparison')
  expect(panel.text()).toContain('abcd')
  expect(panel.text()).toContain('aaaaaaaa')
  expect(panel.text()).toContain('Filter')
  await panel.get('button.repeat-all').trigger('click')
  await flushPromises()
  expect(seen).toEqual(['dialog@v1'])
  expect(wrapper.text()).toContain('Freigabe fehlt')
})

it('lässt beim visuellen Vergleich ohne Freigabe den Prüfpunkt und seine Belege unverändert', async () => {
  const api = setup()
  api.answer(studioCheck.show, () => null)
  const plan = readCheckPlan('standard · Dialog · studio')!
  const current = { ...item, criteria: [{ checked: true, label: 'Dialog', plan }] }
  const { wrapper } = mountWithApp(TicketReview, { api, props: { ticket: current } })
  close = () => wrapper.unmount()
  await flushPromises()
  await wrapper.get('button.compare-design').trigger('click')
  await flushPromises()
  expect(wrapper.text()).toContain('Freigabe fehlt')
  expect(wrapper.text()).toContain('0 nachgewiesen')
  expect(api.browser.openTab).not.toHaveBeenCalled()
})
it('bietet den direkten Einstieg nur für die Prüfspalte an', async () => {
  const api = setup()
  api.workflow.existing.mockResolvedValue({})
  const { wrapper } = mountWithApp(TicketDetails, { api })
  close = () => wrapper.unmount()
  const other = ticket('03')
  const state = openBoard({ tickets: [item, other], ticketPath: other.path })
  await flushPromises()
  expect(wrapper.find('.review-link').exists()).toBe(false)
  state.ticketPath = item.path
  await flushPromises()
  expect(wrapper.get('.review-link').text()).toBe('Prüfen')
  await wrapper.get('.review-link').trigger('click')
  expect(useViewStore().view).toEqual({ kind: 'review', path: item.path })
})
it('zieht nach einer Worktree-Meldung das neue Urteil heran und gruppiert denselben Grund einmal', async () => {
  const api = createFakeApi()
  api.answer(workflow.assignment, () => ({ original: null, current: null }))
  let head = 'abcd'.repeat(10)
  api.answer(git.worktreeDetails, () => ({
    ok: true,
    locked: false,
    head,
    ahead: 1,
    behind: 0,
    commits: [],
    files: [],
    fileCount: 0,
    uncommitted: []
  }))
  const checked = item.criteria[1]!
  const current = { ...item, comments: '', criteria: [checked, { ...checked, label: 'Sortierung' }] }
  const { wrapper } = mountWithApp(TicketReview, { api, language: 'en', props: { ticket: current } })
  close = () => wrapper.unmount()
  const store = useWorktreesStore()
  const tree = {
    path: '/w',
    owner: { kind: 'ticket', feature: 'alpha', number: '02' },
    base: 'main',
    branch: 'neu',
    state: null,
    since: 10
  } as const
  store.worktrees = [tree]
  await flushPromises()
  expect(wrapper.text()).toContain('2 reported')
  head = 'b'.repeat(40)
  store.worktrees = [{ ...tree, head }]
  await flushPromises()
  expect(wrapper.text()).toContain('2 need clarification')
  expect(wrapper.findAll('.finding')).toHaveLength(1)
  expect(wrapper.get('.primary').text()).toBe('Compare revisions')
  expect(wrapper.findAll('[data-criterion]')).toHaveLength(2)
})
it('öffnet per Ticket-ID, beendet eine leere Auswahl und behält den Pfad im Verlauf', async () => {
  const { wrapper } = mountWithApp(ReviewPage, { api: setup() })
  close = () => wrapper.unmount()
  const board = openBoard({ tickets: [item] })
  const view = useViewStore()
  useWorkflowNavigationStore().openReview('alpha/02')
  await flushPromises()
  expect(view.view).toEqual({ kind: 'review', path: item.path })
  expect(wrapper.get('h1').text()).toContain(item.title)
  board.snapshot = { ...board.snapshot!, tickets: [] }
  await flushPromises()
  expect(view.page).toBe('features')
})

it('prüft veraltete Zeilen beim direkten Einstieg in den Notizreiter', async () => {
  const api = setup()
  api.answer(workflow.reviewNotes, () => ({
    notes: [
      {
        id: crypto.randomUUID(),
        version: 1,
        kind: 'note',
        status: 'open',
        revision: 'committed:abc',
        anchor: { kind: 'lines', path: 'x', side: 'old', start: 1, end: 1, text: 'früher' },
        text: 'Bitte prüfen'
      }
    ],
    journal: []
  }))
  api.answer(git.worktreeDetails, () => ({
    ok: true,
    locked: false,
    head: 'a',
    ahead: 1,
    behind: 0,
    commits: [],
    files: [{ path: 'x', from: null, added: 0, deleted: 1, change: 'deleted' }],
    fileCount: 1,
    uncommitted: []
  }))
  api.answer(git.reviewDiff, () => ({ binary: false, hunks: [] }))
  const { wrapper } = mountWithApp(ReviewPage, { api })
  close = () => wrapper.unmount()
  openBoard({ tickets: [item] })
  useWorktreesStore().worktrees = [
    {
      path: '/w',
      owner: { kind: 'ticket', feature: 'alpha', number: '02' },
      base: 'main',
      branch: 'neu',
      state: null,
      since: 10
    }
  ]
  useWorkflowNavigationStore().openReview('alpha/02')
  await flushPromises()
  await wrapper
    .findAll('.review-tabs button')
    .find((button) => button.text().includes('Prüfnotizen'))!
    .trigger('click')
  await flushPromises()
  expect(wrapper.get('.review-notes').text()).toContain('veraltet')
  expect(wrapper.get('.review-notes').text()).toContain('Bitte prüfen')
})

it('übernimmt die datierte Empfehlung erst beim ausdrücklichen Klick und meldet veraltete Fassungen', async () => {
  const api = setup()
  const sessionId = sessionIdFrom('00000000-0000-4000-8000-000000000001')!
  const revision = 'd'.repeat(64)
  api.answer(workflow.independentReview, () => ({
    enabled: true,
    head: 'a'.repeat(40),
    state: 'complete',
    report: {
      sessionId,
      revision,
      observations: ['Farbe'],
      unchecked: [],
      verdict: { date: '2026-12-15', verdict: 'return', reason: 'Rot' }
    }
  }))
  const { wrapper } = mountWithApp(TicketReview, { api, props: { ticket: item } })
  close = () => wrapper.unmount()
  await flushPromises()
  const section = wrapper.get('.independent-review')
  expect(section.text()).toContain('2026-12-15')
  api.answer(workflow.adoptReview, () => ({ kind: 'refused', reason: 'gone' }))
  expect(api.workflow.adoptReview).not.toHaveBeenCalled()
  await section.get('button').trigger('click')
  await flushPromises()
  expect(api.workflow.adoptReview).toHaveBeenCalledWith({ path: item.path, hash: item.hash, sessionId, revision })
  expect(section.get('[role=alert]').text()).toContain('Empfehlung')
  expect(api.workflow.decide).not.toHaveBeenCalled()
})
