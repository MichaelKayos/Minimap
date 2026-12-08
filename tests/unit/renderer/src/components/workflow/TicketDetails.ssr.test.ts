import { createPinia, setActivePinia, type Pinia } from 'pinia'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { Session } from '../../../../../../src/shared/session'
import { defaultConfig } from '../../../../../../src/shared/workflow/config'
import type { Feature, Ticket } from '../../../../../../src/shared/workflow/model'
import { useMessages } from '../../../../../../src/renderer/src/i18n'
import { useSessionsStore } from '../../../../../../src/renderer/src/stores/sessions'
import { useWorkflowStore } from '../../../../../../src/renderer/src/stores/workflow'
import { renderHtml } from '../render.testutil'
import TicketDetails from '../../../../../../src/renderer/src/components/workflow/TicketDetails.vue'

// Die Brücke zum Hauptprozess: `host` für die Tastenkürzel; Aufrufe liefern ein leeres Ergebnis.
vi.mock('../../../../../../src/renderer/src/app/api', () => ({
  api: new Proxy({ host: { id: 'win32' } } as Record<string, unknown>, {
    get: (target, key: string) => target[key] ?? new Proxy({}, { get: () => vi.fn(() => Promise.resolve({})) })
  })
}))

const titles = { inbox: 'Eingang', clarify: 'Klären', ready: 'Bereit', build: 'Bauen', verify: 'Nachprüfen', closed: 'Geschlossen' }

function feature(fields: Partial<Feature> = {}): Feature {
  return {
    id: 'alpha', path: '.scratch/alpha', title: 'Alpha', description: '', hasSpec: true, hasMap: false, hasIssues: true,
    sunset: false, sunsetReason: '', specHash: '', ...fields
  }
}

function ticket(number: string, fields: Partial<Ticket> = {}): Ticket {
  return {
    path: `.scratch/alpha/issues/${number}-t.md`, feature: 'alpha', number, title: `T${number}`, description: '', type: 'task',
    status: 'ready-for-agent', statusText: '', stage: '', blockedBy: [], criteria: [], references: [], sessions: [], archivedFrom: '',
    resolvedFrom: '', sunsetFrom: '', sections: [], comments: '', markdown: '# 01: T01\n', hash: '', ...fields
  }
}

const t = useMessages()
let pinia: Pinia
let workflow: ReturnType<typeof useWorkflowStore>

beforeEach(() => {
  pinia = createPinia()
  setActivePinia(pinia)
  workflow = useWorkflowStore()
  workflow.config = defaultConfig(titles, 'P {{file}}', 'F {{name}}', 'B {{name}}')
  workflow.featureId = 'alpha'
})

/** Öffnet `open` (das erste Ticket) mit den übrigen Tickets im Stand und rendert die Details. */
function render(tickets: Ticket[], options: { feature?: Partial<Feature>; path?: string | undefined } = {}): Promise<string> {
  workflow.snapshot = { root: '.scratch', features: [feature(options.feature)], unreadable: [], tickets }
  workflow.ticketPath = options.path ?? tickets[0]?.path
  return renderHtml(TicketDetails, {}, (app) => app.use(pinia))
}

/** Der Knopf „Wieder öffnen“ (der Text steht auch im Tooltip des Status, darum mit dem Ende des Knopfs). */
const reopenButton = (): RegExp => new RegExp(`</svg> ${t.value.workflow.reopen.action}\\s*</button>`)

/** Das Element mit `id="…"` samt Attributen. */
const tagWithId = (html: string, id: string): string => new RegExp(`<[a-z]+ [^>]*id="${id}"[^>]*>`).exec(html)?.[0] ?? ''

describe('TicketDetails: ohne Ticket', () => {
  it('zeigt nichts, solange kein Ticket offen ist', async () => {
    expect(await render([], { path: undefined })).not.toContain('ticket-details')
  })

  it('sagt, wenn das offene Ticket nicht mehr da ist', async () => {
    const html = await render([], { path: '.scratch/alpha/issues/09-weg.md' })
    expect(html).toContain(`<aside class="ticket-details" aria-label="${t.value.workflow.ticket.label}">`)
    expect(html).toContain('<header class="head gone">')
    expect(html).toContain(`<p class="muted">${t.value.workflow.ticket.gone}</p>`)
    expect(html).toContain(`class="icon-button close" aria-label="${t.value.workflow.ticket.close}"`)
  })
})

describe('TicketDetails: offenes Ticket', () => {
  const open = ticket('01', {
    title: 'Filter',
    statusText: 'ready-for-agent — wartet auf Review',
    criteria: [{ label: 'a', checked: true }, { label: 'b', checked: false }],
    comments: '- Eins\n- Zwei'
  })

  it('zeigt Kopf, Ansichten und die Spalte als Auswahl', async () => {
    const html = await render([open])
    expect(html).toContain('<span class="feature-name">Alpha</span>')
    expect(html).toMatch(/<h2 tabindex="-1">\n<span class="number">#01<\/span> Filter<\/h2>/)
    expect(html).not.toContain('class="read-only"')
    expect(html).toContain(`<nav class="tabs" aria-label="${t.value.workflow.ticket.view}">`)
    expect(html).toMatch(/<button type="button" aria-pressed="true" title="[^"]*">\s*Übersicht|aria-pressed="true"/)
    const select = tagWithId(html, 'ticket-column')
    expect(select).toMatch(/^<select /)
    expect(select).toContain(`title="${t.value.workflow.ticket.fromStatus}"`)
    expect(select).toContain('value="ready"')
    expect(html.match(/<option value="[a-z]+">/g)).toHaveLength(5)
    expect(html).not.toContain('<option value="closed"')
    expect(html).toContain('<small class="status-comment">wartet auf Review</small>')
    expect(html).not.toContain('class="status-word"')
  })

  it('zeigt Kriterien mit Zähler, Balken, Entfernen und dem Feld für ein neues', async () => {
    const html = await render([open])
    expect(html).toMatch(new RegExp(`<small class="count">\\s*${t.value.workflow.ticket.criteriaCount(1, 2)}\\s*</small>`))
    expect(html).toContain('<div class="progress" aria-hidden="true">\n<span style="width:50%;">')
    expect(html).toMatch(/<li class="done">\n<label>\n<input type="checkbox" checked>\n<span>a<\/span>/)
    expect(html).toMatch(/<li class="">\n<label>\n<input type="checkbox">\n<span>b<\/span>/)
    expect(html).toContain(`aria-label="${t.value.workflow.ticket.removeCriterion('b')}"`)
    expect(html).toContain('<form class="manual">')
    expect(tagWithId(html, 'ticket-new-criterion')).toContain(`placeholder="${t.value.workflow.ticket.newCriterion}"`)
  })

  it('zeigt Kommentare eingeklappt mit ihrer Zahl', async () => {
    const html = await render([open])
    expect(html).toContain('<section class="section comments">')
    expect(html).toContain(`<summary>${t.value.workflow.sections.commentsCount(2)}</summary>`)
    expect(html).toContain('<li>Eins</li>')
    expect(html).toContain('<li>Zwei</li>')
  })

  it('bietet unten Archivieren, ein gesperrtes Schließen mit Grund und den Start mit Hinweis', async () => {
    const html = await render([open])
    expect(html).toMatch(new RegExp(`<button type="button" class="button quiet archive-action">\\s*${t.value.workflow.ticket.archive}\\s*</button>`))
    const reason = t.value.workflow.ticket.resolveHint.criteria
    expect(html).toContain(`<span class="close-wrap" title="${reason}">`)
    expect(html).toMatch(/<button type="button" class="button" disabled aria-describedby="ticket-close-refusal">/)
    expect(html).toContain(`<span id="ticket-close-refusal" class="visually-hidden">${reason}</span>`)
    expect(html).toMatch(/<p id="ticket-footer-hint" class="hint">[^<]+<\/p>/)
    expect(html).toMatch(/class="button primary main"[^>]*aria-describedby="ticket-footer-hint"/)
    expect(html).not.toMatch(reopenButton())
  })

  it('erlaubt Schließen, wenn alle Kriterien geprüft sind', async () => {
    const html = await render([ticket('01', { criteria: [{ label: 'a', checked: true }] })])
    expect(html).toContain('<span class="close-wrap">')
    expect(html).not.toContain('ticket-close-refusal')
    expect(html).toContain(`<p id="ticket-footer-hint" class="hint">${t.value.workflow.ticketDetails.closeHint}</p>`)
  })

  it('zeigt die Spalte eines ungeklärten Tickets als Wort, das dem Status folgt', async () => {
    const html = await render([ticket('01', { status: 'needs-triage' })])
    expect(tagWithId(html, 'ticket-column')).toBe('')
    expect(html).toContain('<span class="value">Eingang</span>')
    expect(html).toContain(`<small class="muted">${t.value.workflow.ticket.columnByStatus}</small>`)
  })
})

describe('TicketDetails: Abhängigkeiten und Sessions', () => {
  it('listet offene Abhängigkeiten, vorhandene als Knopf, fehlende als Hinweis', async () => {
    const html = await render([ticket('01', { blockedBy: ['02', '09'] }), ticket('02', { title: 'Vorher' })])
    expect(html).toContain('<dd class="blockers">')
    expect(html).toMatch(/<button type="button" class="text-button blocker">\n?<span class="mono">#02<\/span> <span>Vorher<\/span>/)
    expect(html).toContain(`<span class="muted">${t.value.workflow.ticket.missingTicket('#09')}</span>`)
  })

  it('sagt ohne Session „Noch keine Session“ und nennt unbekannte und bekannte', async () => {
    let html = await render([ticket('01')])
    expect(html).toContain(`<span class="muted">${t.value.workflow.ticket.noSessions}</span>`)

    const session: Session = { id: 'frei', cwd: '', lastActivity: 0, archived: false, status: 'free', location: 'app', title: 'Meine Session' } as Session
    useSessionsStore().sessions = [session]
    html = await render([ticket('01', { sessions: ['frei', 'weg-1234567890'] })])
    expect(html).toContain('<ul class="plain sessions">')
    expect(html).toContain('<button type="button" class="text-button session">')
    expect(html).toContain(`<span class="muted">${t.value.workflow.ticket.unknownSession('weg-1234567890')}</span>`)
    expect(html).toMatch(/<span class="[^"]*session-state[^"]*" title="[^"]*">/)
  })
})

describe('TicketDetails: nur lesen', () => {
  it('zeigt ein geschlossenes Ticket nur zum Lesen, mit „Wieder öffnen“', async () => {
    const html = await render([ticket('01', { status: 'resolved', resolvedFrom: 'ready-for-agent', criteria: [{ label: 'a', checked: true }] })])
    expect(html).toContain('<p class="read-only">')
    expect(html).toContain(t.value.workflow.ticketDetails.readOnlyReason.closed)
    expect(html).toMatch(/<span class="status-word" title="[^"]*">/)
    expect(html).toContain('<span class="value">Geschlossen</span>')
    expect(html).toMatch(/<input type="checkbox" checked disabled>/)
    expect(html).not.toContain('row-action')
    expect(html).not.toContain('<form class="manual">')
    expect(html).toMatch(reopenButton())
    expect(html).not.toContain('close-wrap')
    expect(html).not.toContain('button primary')
    expect(html).toMatch(/<p id="ticket-footer-hint" class="hint">[^<]+<\/p>/)
  })

  it('zeigt ein archiviertes Ticket mit seinem früheren Status und „Wiederherstellen“', async () => {
    const html = await render([ticket('01', { status: 'archived', archivedFrom: 'needs-info' })])
    expect(html).toContain(t.value.workflow.ticketDetails.readOnlyReason.archived)
    expect(html).toMatch(/<span class="value">Archiviert[^<]*<\/span>/)
    expect(html).toContain(t.value.workflow.ticket.restore)
    expect(html).not.toContain('archive-action')
    expect(html).not.toMatch(reopenButton())
  })

  it('zeigt Tickets eines eingestellten Features nur zum Lesen', async () => {
    const html = await render([ticket('01')], { feature: { sunset: true } })
    expect(html).toContain(t.value.workflow.ticketDetails.readOnlyReason.sunset)
    expect(tagWithId(html, 'ticket-column')).toBe('')
    expect(html).not.toMatch(reopenButton())
  })
})

describe('TicketDetails: Markdown', () => {
  it('zeigt im Reiter Markdown die Datei statt der Übersicht', async () => {
    workflow.tab = 'markdown'
    const html = await render([ticket('01')])
    expect(html).toContain('<div class="markdown">')
    expect(html).toContain('<span class="mono">.scratch/alpha/issues/01-t.md</span>')
    expect(html).toContain('<pre># 01: T01\n</pre>')
    expect(html).not.toContain('class="fields"')
  })
})
