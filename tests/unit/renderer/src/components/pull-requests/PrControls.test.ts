import { pullRequests } from '@src/shared/contract/pull-requests'
import { mount, flushPromises, type VueWrapper } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { describe, it, expect } from 'vitest'
import { contract } from '@src/shared/contract'
import { fakeApi } from '@tests/unit/api-module'
import { useAutopilotStore } from '@src/renderer/src/stores/autopilot'
import { useWorkflowRunsStore } from '@src/renderer/src/stores/workflow-runs'
import type { AutopilotView } from '@src/shared/autopilot/runs'
import { usePullRequestsStore } from '@src/renderer/src/stores/pull-requests'
import PrRemote from '@src/renderer/src/components/pull-requests/PrRemote.vue'
import PrAutomation from '@src/renderer/src/components/pull-requests/PrAutomation.vue'
import PrApproval from '@src/renderer/src/components/pull-requests/PrApproval.vue'
import PrFinding from '@src/renderer/src/components/pull-requests/PrFinding.vue'
import PrReview from '@src/renderer/src/components/pull-requests/PrReview.vue'
import type { PrPlatform } from '@src/shared/pr-platform'
import type { PrAction, PrInspection, PrSnapshot, PullRequest } from '@src/shared/pull-requests'
import { prDefaults } from '@src/shared/autopilot/pr-options'
import type { PrBatch } from '@src/shared/autopilot/pull-request'
import { PROMPT_CATALOGUE } from '@src/shared/prompts/catalogue'
import { promptTextViews } from '@src/shared/prompts/prompt-file'

const github: PrPlatform = {
  kind: 'github',
  repository: 'team/demo',
  number: 17,
  url: 'https://github.com/team/demo/pull/17',
  head: 'abc',
  labels: [],
  draft: true,
  author: 'Ada'
}
const discussion = {
  login: 'Ada',
  repository: github.repository,
  head: 'abc',
  number: 17,
  description: 'Remote',
  threads: [{ id: 78, title: 'Titel' }]
}
function item(overrides: Partial<PullRequest> = {}): PullRequest {
  return {
    id: 'csv',
    title: 'CSV',
    description: 'Lokal',
    stage: 'design',
    branch: 'feature/csv',
    base: 'main',
    assignees: [],
    contextId: 'work',
    worktree: '/tree',
    merged: false,
    closed: false,
    local: true,
    platform: null,
    tickets: ['A'],
    notes: [],
    blockers: [],
    favorite: false,
    approval: null,
    ...overrides
  }
}
function setup(pr = item()) {
  const pinia = createPinia()
  setActivePinia(pinia)
  const store = usePullRequestsStore()
  const snapshot: PrSnapshot = { items: [pr], revision: 4, syncedAt: null, invalid: 0, login: 'Ada' }
  const inspection: PrInspection = {
    base: 'def',
    head: 'abc',
    repository: github.repository,
    diff: '',
    dirty: false,
    checks: [],
    comments: [],
    commits: [],
    discussion
  }
  const changes: PrAction[] = []
  const api = fakeApi()
  api.answer(pullRequests.list, () => ({ value: snapshot }))
  api.answer(pullRequests.change, ({ action }) => {
    changes.push(action)
    return { value: snapshot }
  })
  api.answer(pullRequests.inspect, () => ({ value: inspection }))
  store.snapshot = snapshot
  store.open(pr.id)
  store.inspection = inspection
  return { api, store, inspection, pr, changes, global: { plugins: [pinia] } }
}
async function press(view: VueWrapper, text: string) {
  const button = view.findAll('button').find((button) => button.text() === text)
  expect(button, text).toBeDefined()
  await button!.trigger('click')
  await flushPromises()
}

describe('PR-Details und bestätigte GitHub-Aktionen', () => {
  it('bietet nur passende externe Gegenstücke an und bindet die Bestätigung an beide Commit-IDs', async () => {
    const { store, pr, changes, global } = setup()
    const remote = item({ id: 'remote', platform: github, local: false })
    store.snapshot!.items.push(
      remote,
      { ...remote, id: 'wrong', branch: 'anderer' },
      { ...remote, id: 'stale', platform: { ...github, head: 'alt' } },
      { ...remote, id: 'closed', closed: true },
      { ...remote, id: 'base', base: 'release' }
    )
    const view = mount(PrRemote, { props: { pr }, global })
    expect(view.findAll('button').filter((b) => b.text().includes('#17'))).toHaveLength(1)
    await press(view, '#17 CSV')
    await view.get('.pr-row button').trigger('click')
    expect(changes).toEqual([])
    expect(view.text()).toContain('feature/csv')
    await press(view, 'Vorschau bestätigen')
    expect(changes).toEqual([
      {
        kind: 'remote',
        id: 'csv',
        request: { op: 'pair', number: 17, repository: 'team/demo', head: 'abc', base: 'def' }
      }
    ])
    await view.setProps({ pr: item({ platform: github }) })
    await press(view, 'Verknüpfung lösen')
    await press(view, 'Abbrechen')
    expect(changes).toHaveLength(1)
    await press(view, 'Verknüpfung lösen')
    await press(view, 'Vorschau bestätigen')
    expect(changes[1]).toMatchObject({ request: { op: 'unpair', number: 17 } })
    view.unmount()
  })
  it('behält eine öffentliche Antwort bis zur Bestätigung und zeigt Änderungen beider Beschreibungen vorab', async () => {
    const { pr, changes, global, store } = setup(item({ platform: github }))
    const view = mount(PrRemote, { props: { pr }, global })
    await view.get('select').setValue('78')
    await view.get('textarea').setValue('Antwort')
    await press(view, 'Kommentar vorschauen')
    expect(view.text()).toContain('Antwort')
    expect(changes).toHaveLength(0)
    await press(view, 'Auf GitHub senden')
    expect(changes[0]).toMatchObject({
      kind: 'remote',
      request: { op: 'comment', login: 'Ada', body: 'Antwort', reply: 78 }
    })
    expect([...store.drafts.values()]).not.toContain('Antwort')
    await press(view, 'Beschreibung von GitHub verwenden')
    expect(view.findAll('pre').map((p) => p.text())).toEqual(['Lokal', 'Remote'])
    await press(view, 'Vorschau bestätigen')
    expect(changes[1]).toMatchObject({ request: { op: 'pull', local: 'Lokal', previous: 'Remote' } })
    await press(view, 'Lokale Beschreibung veröffentlichen')
    await press(view, 'Vorschau bestätigen')
    expect(changes[2]).toMatchObject({ request: { op: 'push' } })
    view.unmount()
  })
  it('trennt eine fehlgeschlagene Inspektion von einem PR-Wechsel und ignoriert verspätete Ergebnisse', async () => {
    const { store, api, inspection } = setup()
    store.showList()
    await store.inspect()
    expect(store.inspection).toBeUndefined()
    store.open('csv')
    api.answer(pullRequests.inspect, () => ({ reason: 'offline' }))
    await store.inspect()
    expect(store.inspectionProblem).toBe('offline')
    api.answer(pullRequests.inspect, () => {
      throw Error('Fehler')
    })
    await store.inspect()
    expect(store.inspectionProblem).toBe('unavailable')
    api.answer(pullRequests.inspect, () => ({ value: inspection }))
    const stale = store.inspect()
    store.open('andere')
    await stale
    expect(store.inspection).toBeUndefined()
    expect(store.inspecting).toBe(false)
    await store.inspect()
    expect(store.inspection).toEqual(inspection)
  })
})

describe('Prüfung am Commit', () => {
  it('trennt aktuelle Folgearbeit von älteren Befunden und der Freigabe', () => {
    const { global, inspection } = setup()
    const pr = item({
      approvedAt: 100,
      approval: inspection.head + ':' + inspection.base,
      notes: [
        {
          text: 'Alter Hinweis',
          verdict: 'correction',
          head: 'alt',
          base: inspection.base,
          createdAt: 1,
          resolved: true
        },
        {
          text: 'PDF ergänzen',
          verdict: 'followUp',
          head: inspection.head,
          base: inspection.base,
          createdAt: 2,
          resolved: true
        }
      ]
    })
    const view = mount(PrApproval, { props: { pr, inspection }, global })
    expect(view.text()).toContain('PDF ergänzen')
    expect(view.text()).toContain('Freigegeben')
    expect(view.text()).toContain('Ältere Befunde')
    expect(view.find('button').exists()).toBe(false)
    view.unmount()
  })
  it('verweigert die Freigabe mit offenen Punkten und lässt den sauberen Stand explizit freigeben', async () => {
    const { pr, store, global, inspection, changes } = setup()
    const view = mount(PrApproval, { props: { pr, inspection }, global })
    const blocked = () => expect(view.get('button').attributes('disabled')).toBeDefined()
    store.saving = true
    await flushPromises()
    blocked()
    store.saving = false
    await view.setProps({ pr: item({ notes: [{ text: 'Offen', head: 'abc', resolved: false, createdAt: 1 }] }) })
    blocked()
    await view.setProps({ pr: item({ blockers: ['#9'] }) })
    blocked()
    await view.setProps({ pr, inspection: { ...inspection, dirty: true } })
    blocked()
    await view.setProps({ pr: item({ platform: github }), inspection })
    blocked()
    await view.setProps({ pr, inspection: { ...inspection, incomplete: true } })
    blocked()
    expect(view.text()).toContain('Diff unvollständig')
    await view.setProps({
      pr,
      inspection: {
        ...inspection,
        workflows: [{ label: 'CI', workflow: 'w', state: 'stale', path: 'a', required: true }]
      }
    })
    blocked()
    await view.setProps({ pr: item({ platform: github }), inspection: { ...inspection, checksPassed: true } })
    await view.get('button').trigger('click')
    expect(changes).toEqual([{ kind: 'approve', id: 'csv', head: 'abc', base: 'def' }])
    await view.setProps({ pr: item({ approval: 'abc:def' }) })
    expect(view.get('[role=status]').text()).toContain('abc')
    view.unmount()
  })
  it('verankert Befund, Kriterium und Zeile, bewahrt Entwürfe bei Konflikt und leert nur gespeicherte Inhalte', async () => {
    const { pr, global, api, changes, store } = setup()
    store.tab = 'review'
    const view = mount(PrFinding, {
      props: { pr, head: 'abc', draftKey: 'k', mode: 'design', criterion: { path: 'A', label: 'Kontrast' } },
      global
    })
    await view.get('form').trigger('submit')
    expect(changes).toHaveLength(0)
    await view.get('select').setValue('accept')
    await view.get('input').setValue('form.vue:13')
    await view.get('textarea').setValue('Lesbar')
    await view.get('form').trigger('submit')
    await flushPromises()
    expect(changes[0]).toMatchObject({
      kind: 'note',
      verdict: 'accept',
      head: 'abc',
      base: 'def',
      text: expect.stringContaining('Kontrast'),
      resolved: true
    })
    expect(changes[0]).toMatchObject({ text: expect.stringContaining('form.vue:13') })
    expect(store.drafts.has('k')).toBe(false)
    expect(view.get('[role=status]').text()).toContain('abc')
    api.answer(pullRequests.change, () => ({ reason: 'conflict' }))
    await view.get('textarea').setValue('Nicht gespeichert')
    await view.get('form').trigger('submit')
    await flushPromises()
    expect(store.drafts.get('k')).toBe('Nicht gespeichert')
    view.unmount()
  })
  it('liest den Prüfstand je nach Verfügbarkeit aus lokaler Inspektion oder GitHub und sperrt Notizen ohne Stand', async () => {
    const { pr, global, store, changes } = setup(item({ platform: { ...github, head: 'remote' } }))
    store.tab = 'discussion'
    const view = mount(PrReview, { props: { pr }, global })
    expect(view.getComponent(PrFinding).props('head')).toBe('abc')
    store.inspection = undefined
    await flushPromises()
    expect(view.getComponent(PrFinding).props('head')).toBe('remote')
    const form = view.getComponent(PrFinding)
    await form.get('textarea').setValue('Diskussion')
    await form.get('form').trigger('submit')
    await flushPromises()
    expect(changes[0]).toEqual({ kind: 'note', id: 'csv', head: 'remote', resolved: false, text: 'Diskussion' })
    await view.setProps({ pr: item() })
    expect(view.getComponent(PrFinding).props('head')).toBe('')
    view.unmount()
  })
})
describe('Auftrag einer PR-Prüfung aus dem Katalog der Prompttexte (cli-aufrufe/22)', () => {
  async function prepared(answer: () => unknown) {
    const { api, store, pr, global } = setup()
    api.answer(contract.prompts.texts, answer as never)
    store.tab = 'review'
    const view = mount(PrReview, { props: { pr }, global })
    await flushPromises()
    await press(view, 'Auftrag im Composer vorbereiten')
    const [text] = view.emitted('prepare')![0] as [string]
    view.unmount()
    return text.split('\n')
  }
  it('nimmt die Abweichung des Nutzers', async () => {
    const texts = promptTextViews(PROMPT_CATALOGUE, {
      'review.pull-request': { de: { text: 'Eigener Auftrag', base: PROMPT_CATALOGUE.texts.de['review.pull-request'] } }
    })
    expect((await prepared(() => ({ language: 'de', texts })))[0]).toBe('Eigener Auftrag')
  })
  it('nimmt die Vorgabe, wenn das Lesen der Texte scheitert, statt die Zeile wegzulassen', async () => {
    const lines = await prepared(() => {
      throw new Error('weg')
    })
    expect(lines[0]).toBe(PROMPT_CATALOGUE.texts.de['review.pull-request'])
    expect(lines[1]).toBe('CSV')
  })
})
describe('PR-Aufträge über den Autopiloten', () => {
  async function automate(pr = item()) {
    const data = setup(pr)
    const { api, global } = data
    const binding = { id: pr.id, contextId: 'work', branch: 'feature/csv', head: 'abc' }
    const tickets = [{ path: 'A', hash: 'v1', eligible: true, title: 'Export' }]
    const batch: PrBatch[] = []
    api.answer(contract.autopilot.prOptions, () => ({
      value: { project: { ...prDefaults, mode: 'automatic' }, context: null, pr: null, contextId: 'work', revision: 7 }
    }))
    api.answer(contract.autopilot.prPreview, () => ({ binding, tickets, free: 2 }))
    api.answer(contract.autopilot.prStart, (input) => {
      batch.push(input)
      return { started: ['A'], failed: [] }
    })
    const view = mount(PrAutomation, { props: { pr }, global })
    await flushPromises()
    async function start() {
      await press(view, 'Übernahme prüfen')
      await view.get('.candidate input').setValue(true)
      await press(view, 'Auswahl starten (1)')
    }
    return { ...data, view, batch, start, binding }
  }
  it('startet erst nach Auswahl mit gespeicherter Revision und wechselt erst danach die PR-Stufe', async () => {
    const { view, start, batch, changes, binding } = await automate()
    expect(batch).toHaveLength(0)
    await start()
    expect(batch).toEqual([
      { binding, parallel: 2, startMinutes: 15, optionsRevision: 7, tickets: [{ path: 'A', hash: 'v1' }] }
    ])
    expect(changes).toEqual([{ kind: 'stage', id: 'csv', stage: 'in-development' }])
    expect(view.text()).toContain('Gestartet')
    view.unmount()
  })
  it('nennt ein für eine Fastlane angehaltenes Ticket angehalten (workflows/90)', async () => {
    const { view } = await automate()
    const run = { ticket: 'A', start: 1, result: 'running' as const, pullRequest: { id: 'csv' } }
    useAutopilotStore().view = { runs: [run] } as unknown as AutopilotView
    await flushPromises()
    expect(view.text()).toContain('A · läuft')
    useWorkflowRunsStore().stack = { works: [], haltedTickets: ['A'] }
    await flushPromises()
    expect(view.text()).toContain('A · angehalten')
    view.unmount()
  })
  it('belässt die Stufe bei abgelehnter oder unvollständiger Übergabe und meldet fehlende Verknüpfungen', async () => {
    const { api, view, changes, start } = await automate(item({ stage: 'in-development' }))
    api.answer(contract.autopilot.prStart, () => ({ reason: 'stale' }))
    await start()
    expect(view.text()).toContain('Stand geändert')
    api.answer(contract.autopilot.prStart, () => ({ started: [], failed: ['A'] }))
    await start()
    expect(view.text()).toContain('Start fehlgeschlagen')
    const held = [{ path: 'A', reason: 'workflow' as const }]
    api.answer(contract.autopilot.prStart, () => ({ started: [], failed: [], held }))
    await start()
    expect(view.text()).toContain('Workflow hält das Ticket · A')
    expect(view.text()).not.toContain('Start fehlgeschlagen')
    api.answer(contract.autopilot.prStart, () => ({ started: ['A'], failed: [], unlinked: ['A'] }))
    await start()
    expect(view.text()).toContain('Zuordnung prüfen')
    expect(changes).toHaveLength(0)
    view.unmount()
  })
  it('meldet Ausfälle und zeigt nach einem PR-Wechsel keine alte Vorschau', async () => {
    const { api, view, start, changes } = await automate()
    api.answer(contract.autopilot.prStart, () => {
      throw Error('Fehler')
    })
    await start()
    expect(view.text()).toContain('Übergabe nicht verfügbar')
    api.answer(contract.autopilot.prPreview, () => {
      throw Error('Fehler')
    })
    await press(view, 'Übernahme prüfen')
    expect(view.text()).toContain('Übergabe nicht verfügbar')
    await view.setProps({ pr: item({ id: 'neu', tickets: [] }) })
    expect(view.text()).not.toContain('Übergabe nicht verfügbar')
    expect(changes).toHaveLength(0)
    view.unmount()
  })
})
