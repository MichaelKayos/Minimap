import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { defaultConfig } from '@src/shared/workflow/config'
import type { Feature, Ticket } from '@src/shared/workflow/model'
import { useWorkflowStateStore } from '@src/renderer/src/stores/workflow-state'
import { useWorkflowNavigationStore } from '@src/renderer/src/stores/workflow-navigation'
import { providePluginSlots } from '@src/renderer/src/plugins'
import { renderHtml } from '../render.testutil'
import WorkflowBoard from '@src/renderer/src/components/workflow/WorkflowBoard.vue'
import { ticket as buildTicket } from '@tests/unit/builders'
import { entryPath } from '@src/shared/brands'
import { sids } from '@tests/fakes/session-id'

// Auf dem Server gibt es keinen ResizeObserver; das Board misst damit nur den Rand.
vi.stubGlobal(
  'ResizeObserver',
  class {
    observe(): void {}
    unobserve(): void {}
    disconnect(): void {}
  }
)

const titles = {
  inbox: 'Eingang',
  clarify: 'Klären',
  ready: 'Bereit',
  build: 'Bauen',
  verify: 'Nachprüfen',
  closed: 'Geschlossen'
}
const alpha: Feature = {
  id: 'alpha',
  path: entryPath('.scratch/alpha'),
  title: 'Alpha',
  description: '',
  hasSpec: true,
  hasMap: false,
  hasIssues: true,
  sunset: false,
  sunsetReason: '',
  epic: '',
  sessions: [],
  specHash: '',
  autopilot: false,
  fastlane: false
}

function ticket(number: string, fields: Partial<Ticket> = {}): Ticket {
  return buildTicket({ path: `.scratch/alpha/issues/${number}-t.md`, number, title: `Titel ${number}`, ...fields })
}

let pinia: ReturnType<typeof createPinia>
let workflow: ReturnType<typeof useWorkflowStateStore>

function setup(tickets: Ticket[], feature: Partial<Feature> | null = {}): void {
  workflow.snapshot = { root: '.scratch', features: feature ? [{ ...alpha, ...feature }] : [], unreadable: [], tickets }
  workflow.featureId = 'alpha'
}

const render = (): Promise<string> => renderHtml(WorkflowBoard, {}, (app) => app.use(pinia))
/** Der Abschnitt einer Spalte samt Karten. Die Reihenfolge der Klassen gibt der Server-Renderer vor. */
const SECTION = String.raw`<section class="(?:[\w-]+ )*column(?: [\w-]+)*"`
const column = (html: string, id: string): string =>
  html.match(new RegExp(`${SECTION} aria-labelledby="column-${id}"[\\s\\S]*?(?=${SECTION}|$)`))?.[0] ?? ''

beforeEach(() => {
  pinia = createPinia()
  setActivePinia(pinia)
  // Die Hinweise am Ticket kommen von der Erweiterung Worktrees (erweiterungen/08), wie im Setup der Umgebung.
  providePluginSlots()
  workflow = useWorkflowStateStore()
  workflow.config = defaultConfig(titles, 'P', 'F', 'B')
})

describe('WorkflowBoard: Zustände ohne Karten', () => {
  it('sagt, wenn es das Feature nicht mehr gibt', async () => {
    setup([], null)
    const html = await render()
    expect(html).toContain('<p class="notice board-notice">')
    expect(html).not.toContain('class="columns')
    expect(html).not.toContain('class="summary-row"')
    expect(html).not.toContain('class="actions"')
  })

  it('bietet in einem leeren Feature das erste Ticket an', async () => {
    setup([])
    const html = await render()
    expect(html).toContain('<div class="board-empty">')
    expect(html).toContain('<p class="empty-title">')
    expect(html).toContain('<p class="empty-hint">')
    expect(html).toContain('Eingang')
    expect(html).toContain('class="actions"')
    expect(html).not.toContain('class="filters"')
  })

  it('zeigt ein eingestelltes Feature mit Wiederbeleben und ohne neue Arbeit', async () => {
    setup([], { sunset: true, sunsetReason: 'Ersetzt' })
    const html = await render()
    expect(html).toContain('<section class="board-notice sunset" aria-labelledby="sunset-title">')
    expect(html).toContain('Ersetzt')
    expect(html).toContain('class="sunset-actions"')
    expect(html).toMatch(/<button type="button" class="(primary button|button primary)">\s*Wiederbeleben\s*<\/button>/)
    expect(html).not.toContain('class="actions"')
    expect(html).not.toContain('<p class="empty-title">')
    expect(html).toContain('<div class="board-empty">')
  })
})

describe('WorkflowBoard: Spalten und Karten', () => {
  const tickets = (): Ticket[] => [
    ticket('01', {
      criteria: [
        { label: 'a', checked: true },
        { label: 'b', checked: false }
      ],
      references: ['src/a.ts'],
      sessions: sids('s1')
    }),
    ticket('02', { type: 'bug', description: 'Kaputt' }),
    ticket('03', { status: 'resolved' }),
    ticket('04', { status: 'needs-triage' })
  ]

  it('stellt jede Karte in ihre Spalte, mit Zähler, Typ und Hinweisen', async () => {
    setup(tickets())
    workflow.ticketPath = '.scratch/alpha/issues/02-t.md'
    const html = await render()
    expect(html.match(new RegExp(SECTION, 'g'))).toHaveLength(6)
    expect(html).toContain('<span id="board-drag-hint" class="visually-hidden">')
    const ready = column(html, 'ready')
    expect(ready).toContain('<h2 id="column-ready">Bereit</h2>')
    expect(ready).toContain('<span class="count">2</span>')
    expect(ready).toContain('#01')
    expect(ready).toContain('aria-label="1 von 2 Abnahmekriterien geprüft"')
    expect(ready).toMatch(/class="hint"[^>]*>[\s\S]*?1\/2/)
    expect(ready).toMatch(/<span class="(kind bug|bug kind)">/)
    expect(ready).toContain('<p class="card-description truncate" title="Kaputt">Kaputt</p>')
    expect(ready).toMatch(
      /<article class="(card selected|selected card)" draggable="true">[\s\S]*?data-path="\.scratch\/alpha\/issues\/02-t\.md" aria-current="true"/
    )
    expect(ready).toContain('aria-keyshortcuts="Alt+ArrowLeft Alt+ArrowRight"')
    expect(column(html, 'inbox')).toContain('#04')
    const closed = column(html, 'closed')
    expect(closed).toMatch(/<article class="(card done|done card)" draggable="false">/)
    expect(closed).not.toContain('aria-keyshortcuts')
    expect(closed).toContain('class="icon-button info"')
    expect(column(html, 'clarify')).toContain('<p class="empty">')
  })

  it('zeigt Zähler, Suche und Umschalter im Kopf', async () => {
    setup([
      ...tickets(),
      ticket('05', { status: 'archived', archivedFrom: 'needs-info' }),
      ticket('06', { blockedBy: ['02'] })
    ])
    useWorkflowNavigationStore().setOpenOnly(true)
    const html = await render()
    expect(html).toContain('<div class="summary-row">')
    expect(html).toMatch(/<strong>4<\/strong> offen/)
    expect(html).toMatch(/<strong>1<\/strong> blockiert/)
    expect(html).toMatch(/<strong>1<\/strong> geschlossen/)
    expect(html).toMatch(/<strong>1<\/strong> archiviert/)
    expect(html).toMatch(/<span class="result-count" role="status">[^<]*·/)
    expect(html).toContain('<div class="filters">')
    expect(html).toContain('type="search"')
    // `/` wie bisher und Strg+F wie im Feature Backlog, als Taste im leeren Feld (suche/07, Q13).
    expect(html).toMatch(/aria-keyshortcuts="\/ (Control|Meta)\+F"/)
    expect(html).toMatch(/<kbd class="key-hint field-key" aria-hidden="true">(Ctrl|Cmd)\+F<\/kbd>/)
    expect(html.match(/<label class="toggle">/g)).toHaveLength(2)
    expect(html).toContain('<div class="layout segmented" role="group"')
    expect(html).toMatch(/<button type="button" aria-pressed="true">[\s\S]*?Board/)
    // „Nur offene“ blendet die leere geschlossene Spalte aus; ohne „Archiv zeigen“ keine Archiv-Spalte.
    expect(html).not.toContain('column-closed')
    expect(html).not.toContain('column-_archive')
  })

  it('hängt mit „Archiv zeigen“ die Archiv-Spalte ohne Info-Knopf an', async () => {
    setup([...tickets(), ticket('05', { status: 'archived', archivedFrom: 'needs-info' })])
    useWorkflowNavigationStore().showArchived = true
    const html = await render()
    const archive = column(html, '_archive')
    expect(html).toMatch(/<section class="(archive column|column archive)" aria-labelledby="column-_archive">/)
    expect(archive).toContain('#05')
    expect(archive).toMatch(/<article class="(card done|done card)" draggable="false">/)
    expect(archive).not.toContain('class="icon-button info"')
  })

  it('sagt, wenn die Suche nichts findet, und bietet das Zurücksetzen an', async () => {
    setup(tickets())
    useWorkflowNavigationStore().query = 'nichts passt hierzu'
    const html = await render()
    expect(html).toContain('<p class="notice board-notice no-match">')
    expect(html).toContain('<button type="button" class="text-button reset">')
    expect(html.match(/<article class="card/g)).toBeNull()
  })
})

describe('WorkflowBoard: Liste', () => {
  it('zeigt dieselben Tickets als Zeilen mit Typ und Spalte', async () => {
    setup([ticket('01'), ticket('02', { type: 'bug', description: 'Kaputt' }), ticket('03', { status: 'resolved' })])
    useWorkflowNavigationStore().setLayout('list')
    const html = await render()
    expect(html).not.toContain('class="columns')
    expect(html).toContain('<div class="list-wrap">')
    expect(html).toContain('<table class="ticket-list"')
    expect(html.match(/<th scope="col"/g)).toHaveLength(5)
    expect(html.match(/<tbody>[\s\S]*<\/tbody>/)?.[0].match(/<tr[ >]/g)).toHaveLength(3)
    expect(html).toContain('<span class="bug-mark">')
    expect(html).toContain('<p class="card-description truncate">Kaputt</p>')
    expect(html).toMatch(/<tr class="done">/)
    expect(html).toMatch(/<button type="button" aria-pressed="true">[\s\S]*?Liste/)
  })
})

describe('WorkflowBoard: Tickets aus einem Worktree (worktree-management/12)', () => {
  const fromWorktree = (): Ticket[] => [
    ticket('01', { worktree: '/repos/app.worktrees/alpha-01-ein-langer-name' }),
    ticket('02')
  ]
  const hints = (html: string): string[] =>
    html.match(/<span class="(?:hint in-worktree|in-worktree hint)"[^>]*>/g) ?? []

  it('sagt auf der Karte „im Worktree <Name>“, den Namen ganz im Tooltip', async () => {
    setup(fromWorktree())
    const html = await render()
    expect(hints(html)).toEqual([expect.stringContaining('title="im Worktree alpha-01-ein-langer-name"')])
    expect(html).toMatch(/im Worktree<\/span>\s*<bdi class="worktree-name">alpha-01-ein-langer-name<\/bdi>/)
  })

  it('sagt es ebenso in der Liste', async () => {
    setup(fromWorktree())
    useWorkflowNavigationStore().setLayout('list')
    const html = await render()
    expect(hints(html)).toHaveLength(1)
    expect(html).toContain('<bdi class="worktree-name">alpha-01-ein-langer-name</bdi>')
  })

  it('zählt einen Blocker nur mit seinem Stand im Hauptordner als erledigt (Q58)', async () => {
    // `01` ist nur im Worktree resolved, `02` im Hauptordner (doneInMain), im Worktree noch offen.
    const onlyInWorktree = ticket('01', { status: 'resolved', worktree: '/wt/alpha-01' })
    const doneInMain = ticket('02', { stage: 'build', worktree: '/wt/alpha-02' })
    setup([
      onlyInWorktree,
      doneInMain,
      ticket('03', { stage: 'ready', blockedBy: ['01'] }),
      ticket('04', { stage: 'verify', blockedBy: ['02'] })
    ])
    workflow.snapshot = { ...workflow.snapshot!, doneInMain: [doneInMain.path] }
    const html = await render()
    const blocked = /class="(?:state blocked|blocked state)"/
    expect(column(html, 'ready')).toMatch(blocked)
    expect(column(html, 'verify')).not.toMatch(blocked)
    expect(html).toMatch(/<strong>1<\/strong> blockiert/)
  })
})
