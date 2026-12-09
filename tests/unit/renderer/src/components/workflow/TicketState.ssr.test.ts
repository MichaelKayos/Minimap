import { createPinia, setActivePinia, type Pinia } from 'pinia'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { Session } from '../../../../../../src/shared/session'
import type { Blocker } from '../../../../../../src/shared/workflow/board'
import { defaultConfig } from '../../../../../../src/shared/workflow/config'
import type { Feature, Ticket } from '../../../../../../src/shared/workflow/model'
import type { SessionTemplate } from '../../../../../../src/shared/workflow/templates'
import { useMessages } from '../../../../../../src/renderer/src/i18n'
import { useSessionsStore } from '../../../../../../src/renderer/src/stores/sessions'
import { useWorkflowStore } from '../../../../../../src/renderer/src/stores/workflow'
import { renderHtml } from '../render.testutil'
import TicketState from '../../../../../../src/renderer/src/components/workflow/TicketState.vue'

// Die Brücke zum Hauptprozess: Beim Rendern auf dem Server ruft niemand sie auf.
vi.mock('../../../../../../src/renderer/src/app/api', () => ({ api: new Proxy({ host: { id: 'win32' } } as Record<string, unknown>, { get: (target, key: string) => target[key] ?? new Proxy({}, { get: () => vi.fn() }) }) }))

const titles = { inbox: 'Eingang', clarify: 'Klären', ready: 'Bereit', build: 'Bauen', verify: 'Nachprüfen', closed: 'Geschlossen' }
const feature: Feature = {
  id: 'alpha', path: '.scratch/alpha', title: 'Alpha', description: '', hasSpec: true, hasMap: false, hasIssues: true,
  sunset: false, sunsetReason: '', epic: '', specHash: ''
}

function ticket(number: string, fields: Partial<Ticket> = {}): Ticket {
  return {
    path: `.scratch/alpha/issues/${number}-t.md`, feature: 'alpha', number, title: `T${number}`, description: '', type: 'task',
    status: 'ready-for-agent', statusText: '', stage: '', blockedBy: [], criteria: [], references: [], sessions: [], archivedFrom: '',
    resolvedFrom: '', sunsetFrom: '', sections: [], comments: '', markdown: '', hash: '', ...fields
  }
}

const template = (id: string, fields: Partial<SessionTemplate>): SessionTemplate =>
  ({ id, origin: 'repo', name: id, description: '', entries: [], defaults: [], prompt: '', ...fields })
const session = (id: string, fields: Partial<Session>): Session => ({ id, cwd: '', lastActivity: 0, archived: false, ...fields })
const blocker = (number: string, target?: Ticket): Blocker => ({ id: number, feature: 'alpha', number, elsewhere: false, ticket: target })

const t = useMessages()
let pinia: Pinia
let workflow: ReturnType<typeof useWorkflowStore>

beforeEach(() => {
  pinia = createPinia()
  setActivePinia(pinia)
  workflow = useWorkflowStore()
  workflow.config = defaultConfig(titles, 'P {{file}}', 'F {{name}}', 'B {{name}}')
  workflow.templateLists = {
    repo: [template('bauen', { name: 'Bauen', entries: ['ticket', 'bug-ticket'], defaults: ['ticket', 'bug-ticket'], prompt: 'BAUEN {{file}}' })],
    local: [],
    invalid: []
  }
})

/** Rendert das Ticket, das dafür im Stand steht. */
function render(subject: Ticket, blockers: Blocker[] = []): Promise<string> {
  workflow.snapshot = { root: '.scratch', features: [feature], unreadable: [], tickets: [subject] }
  return renderHtml(TicketState, { ticket: subject, blockers }, (app) => app.use(pinia))
}

/** Die Klassen des Worts links (das erste `span` mit der Klasse `state`), sortiert. */
function wordClasses(html: string): string[] {
  const all = [...html.matchAll(/<span class="([^"]*)"/g)].map((match) => match[1]!.split(' '))
  return (all.find((classes) => classes.includes('state')) ?? []).sort()
}

describe('TicketState: das Wort', () => {
  it('nennt archivierte und geschlossene Tickets, ohne Knöpfe', async () => {
    let html = await render(ticket('01', { status: 'archived' }))
    expect(html).toContain(`<span class="state archived" title="${workflow.statusTitle('archived')}">`)
    expect(html).toContain(workflow.statusLabel('archived'))
    expect(html).not.toContain('state-actions')
    html = await render(ticket('01', { status: 'resolved' }))
    expect(html).toContain(`<span class="state closed" title="${workflow.statusTitle('resolved')}">`)
    expect(html).not.toContain('state-actions')
  })

  it('zeigt „Session startet …“ statt eines Starts', async () => {
    workflow.startingSessions = new Set(['.scratch/alpha/issues/01-t.md'])
    const html = await render(ticket('01'))
    expect(html).toContain('<span class="state starting">')
    expect(html).toContain(t.value.workflow.startingSession.label)
    expect(html).not.toContain('state-actions')
  })

  it('listet offene Abhängigkeiten, vorhandene als Knopf, fehlende als Text, mit Komma dazwischen', async () => {
    const other = ticket('02', { title: 'Vorher' })
    const html = await render(ticket('01', { blockedBy: ['02', '09'] }), [blocker('02', other), blocker('09')])
    expect(html).toContain('<span class="state blocked">')
    expect(html).toContain(t.value.workflow.board.blockedWord)
    expect(html).toContain(`<button type="button" class="blocker" aria-label="${t.value.workflow.board.blockerOpen('#02')}" title="Vorher">#02</button>`)
    expect(html).toContain('<span class="blocker missing">#09</span>')
    expect(html).toMatch(/#02<\/button>, \n?<span class="blocker missing">/)
    expect(html).not.toMatch(/#09<\/span>, /)
  })

  it('zeigt sonst den Status als Wort, ohne Status „ohne Status“', async () => {
    let html = await render(ticket('01', { status: 'needs-info' }))
    expect(html).toContain(`<span class="state status" title="${workflow.statusTitle('needs-info')}">${workflow.statusLabel('needs-info')}</span>`)
    html = await render(ticket('01', { status: '' }))
    expect(html).toContain(`<span class="state none">${t.value.workflow.board.noStatus}</span>`)
  })

  it('nennt eine Session, die dich braucht, und bietet „Öffnen“ statt eines Starts', async () => {
    useSessionsStore().sessions = [session('s1', { status: 'needs-you', location: 'app' })]
    const html = await render(ticket('01', { sessions: ['s1'] }))
    expect(wordClasses(html)).toContain('session')
    expect(html).toContain('<span class="status-dot" aria-hidden="true">')
    const open = t.value.workflow.board.openSession('#01')
    expect(html).toMatch(new RegExp(`<button type="button" class="(state-button open labelled|labelled state-button open)" aria-label="${open}" title="${open}">`))
    expect(html).toContain(`<span>${t.value.workflow.board.openShort}</span>`)
    expect(html).not.toContain('state-button start')
  })
})

describe('TicketState: Knöpfe', () => {
  it('bietet den Start nach der Standard-Vorlage, beim Bau mit Akzent', async () => {
    const html = await render(ticket('01'))
    expect(html).toContain('<span class="state-actions">')
    expect(html).toContain(`aria-label="${t.value.workflow.templates.picker.startTicket('Bauen', '#01')}"`)
    expect(html).toMatch(/class="state-button start labelled main accent"|class="accent state-button start labelled main"/)
    expect(html).toMatch(/<span class="start-name"[^>]*>Bauen<\/span>/)
    expect(html).not.toContain('state-button open')
  })

  it('bietet ohne Akzent den Start für ein Ticket, das noch geklärt wird', async () => {
    const html = await render(ticket('01', { status: 'needs-info' }))
    expect(html).toMatch(/class="state-button start labelled main"/)
  })

  it('zeigt eine freie Session als Wort neben dem Öffnen-Knopf ohne Text', async () => {
    useSessionsStore().sessions = [session('s1', { status: 'free', location: 'app' })]
    const html = await render(ticket('01', { sessions: ['s1'] }))
    expect(wordClasses(html)).toContain('session')
    const open = t.value.workflow.board.openSession('#01')
    expect(html).toMatch(new RegExp(`<button type="button" class="state-button open( )?" aria-label="${open}"`))
    expect(html).not.toContain(`<span>${t.value.workflow.board.openShort}</span>`)
  })
})
