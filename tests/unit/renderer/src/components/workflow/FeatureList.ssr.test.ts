import { createPinia, setActivePinia } from 'pinia'
import { describe, expect, it } from 'vitest'
import { defaultConfig } from '@src/shared/workflow/config'
import type { Session } from '@src/shared/session'
import type { Feature, Ticket, WorkflowSnapshot } from '@src/shared/workflow/model'
import { useSessionsStore } from '@src/renderer/src/stores/sessions'
import { useWorkflowStateStore } from '@src/renderer/src/stores/workflow-state'
import { useWorkflowNavigationStore } from '@src/renderer/src/stores/workflow-navigation'
import { renderHtml } from '../render.testutil'
import FeatureList from '@src/renderer/src/components/workflow/FeatureList.vue'
import { ticket as buildTicket, session as buildSession } from '@tests/unit/builders'
import { entryPath } from '@src/shared/brands'
import { sids } from '@tests/fakes/session-id'

const titles = {
  inbox: 'Eingang',
  clarify: 'Klären',
  ready: 'Bereit',
  build: 'Bauen',
  verify: 'Nachprüfen',
  closed: 'Geschlossen'
}

function feature(id: string, fields: Partial<Feature> = {}): Feature {
  return {
    id,
    path: entryPath(`.scratch/${id}`),
    title: id.toUpperCase(),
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
    fastlane: false,
    ...fields
  }
}

function ticket(owner: string, number: string, fields: Partial<Ticket> = {}): Ticket {
  return buildTicket({
    path: `.scratch/${owner}/issues/${number}-t.md`,
    feature: owner,
    number,
    title: `T${number}`,
    ...fields
  })
}

const session = (id: string, status: Session['status']): Session =>
  buildSession({ id, cwd: '', status, location: 'app' })

interface Setup {
  snapshot?: Partial<WorkflowSnapshot> | undefined
  query?: string
  showSunset?: boolean
  sessions?: Session[]
  config?: boolean
  /** Die Priorität der Features ohne Epic; setzt die Konfiguration (workflow-board/60). */
  looseFeatures?: string[]
}

function render(setup: Setup = {}): Promise<string> {
  const pinia = createPinia()
  setActivePinia(pinia)
  const workflow = useWorkflowStateStore()
  if (setup.snapshot)
    workflow.snapshot = { root: '.scratch', features: [], tickets: [], unreadable: [], ...setup.snapshot }
  if (setup.config || setup.looseFeatures)
    workflow.config = { ...defaultConfig(titles, 'P', 'F', 'B'), looseFeatures: setup.looseFeatures ?? [] }
  useWorkflowNavigationStore().featureQuery = setup.query ?? ''
  useWorkflowNavigationStore().showSunset = setup.showSunset ?? false
  useSessionsStore().sessions = setup.sessions ?? []
  return renderHtml(FeatureList, {}, (app) => app.use(pinia))
}

/**
 * Ein Starttag mit genau diesen Klassen in beliebiger Folge (der Server ordnet
 * feste und gebundene Klassen nicht immer gleich) und `attribute` darin.
 */
function element(tagName: string, classes: string[], attribute = ''): RegExp {
  const each = classes.map((name) => `(?=[^"]*\\b${name}\\b)`).join('')
  const exact = `(?:[\\w-]+ ?){${classes.length}}`
  return new RegExp(`<${tagName}(?: [^>]*)? class="${each}${exact}"[^>]*${attribute}[^>]*>`)
}

/** Die Zeile eines Features, vom Knopf bis zu seinem Ende. */
function row(html: string, title: string): string {
  return html.split('<li>').find((part) => part.includes(`<strong>${title}</strong>`)) ?? ''
}

describe('FeatureList: Kopf', () => {
  it('zeigt beim Lesen nur den Hinweis und sperrt „Workflow konfigurieren“ ohne Konfiguration', async () => {
    const html = await render()
    expect(html).toContain('Features werden gelesen …')
    expect(html).not.toContain('class="meta"')
    expect(html).toContain('aria-disabled="true" title="Die Konfiguration wird noch gelesen …"')
    expect(html).not.toContain('Neues Feature')
  })

  it('nennt Basisordner, Zahl der Features und offene Tickets', async () => {
    const html = await render({
      config: true,
      snapshot: {
        features: [feature('alpha'), feature('beta')],
        tickets: [ticket('alpha', '01'), ticket('beta', '01'), ticket('beta', '02', { status: 'resolved' })]
      }
    })
    expect(html).toContain('<code class="root" title="Basisordner">.scratch/</code>')
    expect(html).toContain('<span>2 Features</span>')
    expect(html).toContain('<span>2 offene Tickets</span>')
    expect(html).toContain('aria-disabled="false"')
    expect(html).toContain('class="button"')
    expect(html).toContain('Neues Feature')
  })
})

describe('FeatureList: Zeilen', () => {
  it('zeigt Fortschritt, Blockierte und Geschlossene je Feature', async () => {
    const html = await render({
      snapshot: {
        features: [feature('alpha', { description: 'Erste Stufe' })],
        tickets: [
          ticket('alpha', '01'),
          ticket('alpha', '02', { blockedBy: ['01'] }),
          ticket('alpha', '03', { status: 'resolved' }),
          ticket('alpha', '04', { status: 'resolved' })
        ]
      }
    })
    const alpha = row(html, 'ALPHA')
    expect(alpha).toContain('class="feature-row"')
    expect(alpha).toContain('<span class="description">Erste Stufe</span>')
    expect(alpha).toContain('<span class="path truncate">.scratch/alpha/</span>')
    expect(alpha).toContain('<span class="done" style="width:50%;">')
    expect(alpha).toContain('<span class="stuck" style="width:25%;">')
    expect(alpha).toContain('<strong>2</strong> offen')
    expect(alpha).toContain('class="blocked"')
    expect(alpha).toContain('<strong>1</strong> blockiert')
    expect(alpha).toContain('<strong>2</strong> geschlossen')
    expect(alpha).not.toContain('class="zero"')
    expect(alpha).not.toContain('class="none"')
  })

  it('sagt „Keine Tickets“ und markiert leere Zähler', async () => {
    const html = await render({
      snapshot: {
        features: [feature('leer'), feature('fertig')],
        tickets: [ticket('fertig', '01', { status: 'resolved' })]
      }
    })
    expect(row(html, 'LEER')).toContain('<span class="none">Keine Tickets</span>')
    expect(row(html, 'LEER')).not.toContain('class="bar"')
    const done = row(html, 'FERTIG')
    expect(done).toMatch(/<span class="zero">\s*<strong>0<\/strong> offen/)
    expect(done).not.toContain('class="blocked"')
    expect(done).toMatch(/<span class="">\s*<strong>1<\/strong> geschlossen/)
  })

  it('ordnet Features nach der Priorität statt nach Dringlichkeit und zeigt die Sessions (workflow-board/60)', async () => {
    const html = await render({
      snapshot: {
        features: [feature('ruhig'), feature('wartet'), feature('laeuft')],
        tickets: [ticket('wartet', '01', { sessions: sids('s1') }), ticket('laeuft', '01', { sessions: sids('s2') })]
      },
      sessions: [session('s1', 'needs-you'), session('s2', 'running')],
      looseFeatures: ['ruhig']
    })
    // Gelistet zuerst, dann alphabetisch: Was dich braucht, springt nicht nach oben.
    const order = ['RUHIG', 'LAEUFT', 'WARTET'].map((title) => html.indexOf(`<strong>${title}</strong>`))
    expect(order).toEqual([...order].sort((a, b) => a - b))
    const waiting = row(html, 'WARTET')
    expect(waiting).toMatch(element('button', ['feature-row', 'needs-you']))
    expect(waiting).toContain('class="chip status-needs-you"')
    expect(waiting).not.toContain('class="chip status-running"')
    const running = row(html, 'LAEUFT')
    expect(running).toContain('class="feature-row"')
    expect(running).toContain('class="chip status-running"')
    expect(row(html, 'RUHIG')).not.toContain('class="attention"')
  })

  it('blendet Eingestellte aus und zeigt sie mit Kennzeichen, wenn gewünscht', async () => {
    const snapshot = { features: [feature('alpha'), feature('alt', { sunset: true })] }
    const hidden = await render({ snapshot })
    expect(hidden).not.toContain('<strong>ALT</strong>')
    expect(hidden).toContain('Eingestellte zeigen (1)')
    expect(hidden).toContain('<span>1 Feature</span>')
    const shown = await render({ snapshot, showSunset: true })
    expect(row(shown, 'ALT')).toMatch(element('button', ['feature-row', 'sunset']))
    expect(row(shown, 'ALT')).toContain('<span class="quiet-badge">Eingestellt</span>')
    expect(row(shown, 'ALPHA')).not.toContain('class="badge"')
  })
})

describe('FeatureList: Suche und Filter', () => {
  it('zeigt die Suche mit Tastenhinweis und die Zahl nur beim Suchen', async () => {
    const html = await render({ snapshot: { features: [feature('alpha')] } })
    expect(html).toContain('class="filters"')
    expect(html).toContain('type="search" class="search" placeholder="Features suchen" aria-label="Features suchen"')
    expect(html).toContain('aria-controls="feature-list"')
    expect(html).toMatch(/<kbd class="key-hint field-key" aria-hidden="true" title="Suche: [^"]+">/)
    expect(html).not.toContain('class="toggle"')
    expect(html).toMatch(element('p', ['list-heading', 'visually-hidden'], 'role="status"'))
    expect(html).toContain('role="status">1 Feature</p>')
    expect(html).toContain('<ul id="feature-list" class="feature-list" aria-labelledby="feature-list-heading">')
  })

  it('filtert beim Suchen, nennt die Treffer und sagt, wenn keiner passt', async () => {
    const snapshot = { features: [feature('alpha'), feature('beta')] }
    const found = await render({ snapshot, query: 'alp' })
    expect(found).toMatch(element('p', ['list-heading'], 'role="status"'))
    expect(found).toContain('1 von 2 Features')
    expect(found).not.toContain('<strong>BETA</strong>')
    expect(found).not.toMatch(/<kbd class="key-hint field-key" aria-hidden/)
    const none = await render({ snapshot, query: 'zeta' })
    expect(none).toContain('<p class="empty">Kein Feature passt zu „zeta“.</p>')
    expect(none).not.toContain('id="feature-list"')
  })
})

describe('FeatureList: Basisordner und leere Zustände', () => {
  it('meldet einen kaputten Basisordner als Fehler und bis zu drei unlesbare Dateien', async () => {
    const html = await render({
      snapshot: {
        problem: 'not-folder',
        features: [feature('alpha')],
        unreadable: ['a.md', 'b.md', 'c.md', 'd.md', 'e.md']
      }
    })
    expect(html).toMatch(element('p', ['problem', 'error'], 'role="alert"'))
    expect(html).toContain('Basisordner .scratch:')
    expect(html).not.toContain('„Neues Feature“ legt ihn an.')
    expect(html).toContain('<div class="problem error" role="alert">')
    expect(html).toContain('<p>5 Dateien ließen sich nicht lesen:</p>')
    expect(html.match(/<li>\s*<code>/g)).toHaveLength(3)
    expect(html).toContain('<li>und 2 weitere</li>')
  })

  it('nennt einen fehlenden Basisordner ruhig über der Liste, ohne Features im leeren Zustand', async () => {
    const withFeatures = await render({ snapshot: { problem: 'missing', features: [feature('alpha')] } })
    expect(withFeatures).toMatch(element('p', ['problem'], 'role="status"'))
    expect(withFeatures).toContain('„Neues Feature“ legt ihn an.')
    const empty = await render({ snapshot: { problem: 'missing' } })
    expect(empty).not.toContain('class="problem')
    expect(empty).toContain('<div class="empty">')
    expect(empty).toContain('<p>Keine Features in diesem Ordner.</p>')
    expect(empty).toMatch(/<p class="hint">\s*Basisordner \.scratch: [^<]+ „Neues Feature“ legt ihn an\.\s*<\/p>/)
    expect(empty).toContain('class="button primary empty-action"')
    expect(empty).not.toContain('class="filters"')
  })

  it('erklärt ohne Features, was eines ist, und sagt, wenn alle eingestellt sind', async () => {
    const empty = await render({ snapshot: {} })
    expect(empty).toContain(
      '<p class="hint">Ein Feature ist ein Ordner unter .scratch/ mit spec.md, map.md oder issues/.</p>'
    )
    const sunset = await render({ snapshot: { features: [feature('alt', { sunset: true })] } })
    expect(sunset).toContain('<p class="empty">Alle Features in diesem Ordner sind eingestellt.</p>')
    expect(sunset).not.toContain('empty-action')
  })
})
