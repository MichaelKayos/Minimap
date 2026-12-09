import { createPinia, setActivePinia } from 'pinia'
import { describe, expect, it, vi } from 'vitest'
import { defaultConfig } from '../../../../../../src/shared/workflow/config'
import type { Ticket, WorkflowConfig } from '../../../../../../src/shared/workflow/model'
import { useWorkflowStore } from '../../../../../../src/renderer/src/stores/workflow'
import { renderHtml } from '../render.testutil'
import WorkflowConfigDialog from '../../../../../../src/renderer/src/components/workflow/WorkflowConfigDialog.vue'

// Die Brücke zum Hauptprozess: Jede Methode antwortet nie, damit nach dem Rendern nichts mehr geschieht.
vi.mock('../../../../../../src/renderer/src/app/api', () => ({
  api: new Proxy({}, { get: () => new Proxy({}, { get: () => () => new Promise(() => undefined) }) })
}))

const titles = {
  inbox: 'Eingang',
  clarify: 'Klären',
  ready: 'Bereit',
  build: 'Bauen',
  verify: 'Nachprüfen',
  closed: 'Geschlossen'
}

const ticket = (stage: string, status = 'ready-for-agent'): Ticket =>
  ({
    path: `.scratch/alpha/issues/0${stage.length}-t.md`,
    feature: 'alpha',
    number: '01',
    title: 'T',
    description: '',
    type: 'task',
    status,
    statusText: '',
    stage,
    blockedBy: [],
    criteria: [],
    references: [],
    sessions: [],
    archivedFrom: '',
    resolvedFrom: '',
    sunsetFrom: '',
    sections: [],
    comments: '',
    markdown: '',
    hash: ''
  }) as Ticket

function render(patch: Partial<WorkflowConfig> = {}, tickets: Ticket[] = []): Promise<string> {
  const pinia = createPinia()
  setActivePinia(pinia)
  const workflow = useWorkflowStore()
  workflow.config = { ...defaultConfig(titles, 'P', 'F', 'B'), ...patch }
  workflow.snapshot = { root: '.scratch', features: [], tickets, unreadable: [] }
  return renderHtml(WorkflowConfigDialog, {}, (app) => app.use(pinia))
}

/** Der Text in einem Stück HTML, Leerraum zusammengefasst. */
const textOf = (html: string): string =>
  html
    .replace(/<[^>]+>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
/** Ein Element samt Inhalt, gefunden über den Anfang seines Tags, bis zum ersten passenden Ende. */
const element = (html: string, start: string, end: string): string => {
  const at = html.indexOf(start)
  return at < 0 ? '' : html.slice(at, html.indexOf(end, at) + end.length)
}
const rows = (html: string): string[] => html.match(/<li class="column-row">[\s\S]*?<\/li>/g) ?? []
const selects = (html: string): string[] => html.match(/<select[\s\S]*?<\/select>/g) ?? []
const optionCount = (select: string): number => (select.match(/<option /g) ?? []).length

describe('WorkflowConfigDialog', () => {
  it('zeigt die Reiter, den Ort der Konfiguration und den Basisordner vor der Prüfung', async () => {
    const html = await render()
    expect(html).toContain('<dialog class="modal-dialog workflow-dialog wide workflow-config"')
    expect(html).toContain('<p class="intro">Gilt für diesen Ordner.</p>')
    expect(html).toContain(
      '<button id="workflow-tab-workflow" type="button" role="tab" aria-selected="true" aria-controls="workflow-panel-workflow" tabindex="0">'
    )
    expect(html).toContain(
      '<button id="workflow-tab-templates" type="button" role="tab" aria-selected="false" aria-controls="workflow-panel-templates" tabindex="-1">'
    )
    expect(textOf(element(html, 'id="workflow-tab-templates"', '</button>'))).toContain('Vorlagen')
    expect(html).toContain('<section class="config-source"')
    expect(html).toContain('<input id="workflow-root" class="root-input" value=".scratch"')
    const state = element(html, '<small id="workflow-root-state"', '</small>')
    expect(state).toContain('class="root-state"')
    expect(textOf(state)).toBe('Relativer Pfad im Ordner, etwa .scratch oder docs/features.')
    expect(html).not.toContain('footer-note')
  })

  it('meldet einen ungültigen Basisordner rot und nennt ihn als Grund im Fuß', async () => {
    const html = await render({ root: '../draußen' })
    expect(html).toMatch(/<input id="workflow-root" class="root-input" value="..\/draußen"[^>]*aria-invalid="true"/)
    const state = element(html, '<small id="workflow-root-state"', '</small>')
    expect(state).toMatch(/class="[^"]*\berror\b/)
    expect(state).not.toMatch(/class="[^"]*\bok\b/)
    expect(textOf(state)).toContain('Basisordner ../draußen:')
    expect(textOf(element(html, '<p class="footer-note"', '</p>'))).toBe('Prüf den Basisordner, um zu speichern.')
    expect(html).toMatch(/<button type="submit" class="button primary" disabled>/)
  })

  it('listet die Spalten mit Position, ID und dem Grund, warum eine bleibt', async () => {
    const html = await render({}, [ticket('build'), ticket('ready', 'resolved')])
    const list = rows(html)
    expect(list).toHaveLength(6)
    expect(list[0]).toContain('<span class="position" aria-hidden="true">1</span>')
    expect(list[0]).toContain('<code class="column-id" title="inbox">inbox</code>')
    expect(list[0]).toContain('value="Eingang"')
    expect(list[0]).not.toContain('keep-reason')
    expect(list[0]).toMatch(/<button type="button" class="icon-button" disabled aria-label="Eingang nach links"/)
    expect(list[0]).toContain('aria-disabled="false" aria-label="Eingang entfernen"')
    // „Bereit“ hat nur ein geschlossenes Ticket mit stage: Es hält die Spalte nicht.
    expect(list[2]).not.toContain('keep-reason')
    expect(textOf(element(list[3]!, '<span class="keep-reason">', '</span>'))).toBe('hat Tickets')
    expect(list[3]).toContain(
      'aria-disabled="true" aria-label="Bauen bleibt: Offene Tickets stehen per stage in dieser Spalte."'
    )
    expect(textOf(element(list[5]!, '<span class="keep-reason">', '</span>'))).toBe('Abschlussspalte')
    expect(list[5]).toMatch(/<button type="button" class="icon-button" disabled aria-label="Geschlossen nach rechts"/)
    expect(textOf(element(html, '<small class="column-count">', '</small>'))).toBe('6 von 12 Spalten')
    expect(html).toMatch(/<button type="button" class="button add-column">/)
  })

  it('markiert eine Spalte ohne Namen als ungültig', async () => {
    const config = defaultConfig(titles, 'P', 'F', 'B')
    const html = await render({
      columns: config.columns.map((column) => (column.id === 'ready' ? { ...column, title: ' ' } : column))
    })
    expect(rows(html)[2]).toContain('aria-invalid="true"')
    expect(rows(html)[1]).toContain('aria-invalid="false"')
  })

  it('bietet in der Zuordnung offene Spalten an, für „resolved“ alle, und als Ziel „Spalte beibehalten“', async () => {
    const html = await render()
    const all = selects(element(html, 'id="workflow-panel-workflow"', 'id="workflow-panel-templates"'))
    // Auffangspalte, sieben Status, Zielspalte.
    expect(all).toHaveLength(9)
    expect(optionCount(all[0]!)).toBe(5)
    expect(all[0]).not.toContain('value="closed"')
    expect(all.slice(1, 8).map(optionCount)).toEqual([5, 5, 5, 5, 5, 5, 6])
    expect(all[8]).toContain('<select id="workflow-session-target"')
    expect(all[8]).toContain('<option value="">Spalte beibehalten</option>')
    expect(optionCount(all[8]!)).toBe(6)
    expect(html).toMatch(/<span class="status-name">[^<]+<\/span>\n<code>needs-triage<\/code>/)
    expect((html.match(/<label class="mapping-row">/g) ?? []).length).toBe(7)
  })

  it('hält die Schalter für Sessions bei „Neues Ticket“ und „Neues Feature“', async () => {
    const on = await render()
    expect(on).toMatch(/<input type="checkbox" checked aria-describedby="workflow-ticket-session-hint">/)
    expect(on).toMatch(/<input type="checkbox" checked aria-describedby="workflow-feature-session-hint">/)
    const off = await render({ ticketSession: false })
    expect(off).toMatch(/<input type="checkbox" aria-describedby="workflow-ticket-session-hint">/)
  })

  it('zeigt im Fuß Abbrechen und Speichern mit ihren Tasten', async () => {
    const html = await render()
    expect(textOf(element(html, '<div class="dialog-actions">', '</div>'))).toMatch(/^Abbrechen Esc Speichern \S+$/)
  })
})
