import { createPinia, setActivePinia } from 'pinia'
import { describe, expect, it } from 'vitest'
import { defaultConfig } from '@src/shared/workflow/config'
import type { SessionTemplate, TemplateLists } from '@src/shared/workflow/templates'
import { useWorkflowStateStore } from '@src/renderer/src/stores/workflow-state'
import { useWorkflowTemplatesStore } from '@src/renderer/src/stores/workflow-templates'
import { renderHtml } from '../render.testutil'
import ConfigTemplatesTab from '@src/renderer/src/components/workflow/ConfigTemplatesTab.vue'

const titles = {
  inbox: 'Eingang',
  clarify: 'Klären',
  ready: 'Bereit',
  build: 'Bauen',
  verify: 'Nachprüfen',
  closed: 'Geschlossen'
}

function template(id: string, fields: Partial<SessionTemplate> = {}): SessionTemplate {
  return {
    id,
    origin: 'repo',
    name: id,
    description: '',
    entries: ['ticket'],
    defaults: [],
    prompt: `Prompt ${id}`,
    hash: 'h',
    ...fields
  } as SessionTemplate
}

function render(lists: Partial<TemplateLists> = {}): Promise<string> {
  const pinia = createPinia()
  setActivePinia(pinia)
  const workflow = useWorkflowStateStore()
  workflow.config = defaultConfig(titles, 'P', 'F', 'B')
  useWorkflowTemplatesStore().templateLists = { repo: [], local: [], invalid: [], ...lists }
  return renderHtml(ConfigTemplatesTab, {}, (app) => app.use(pinia))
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
const items = (html: string): string[] =>
  element(html, '<ul class="template-list"', '</ul>').match(/<button[\s\S]*?<\/button>/g) ?? []
const entryRows = (html: string): string[] => html.match(/<div class="[^"]*entry-row[^"]*">[\s\S]*?<\/div>/g) ?? []
const options = (select: string): string[] => (select.match(/<option[^>]*>[^<]*<\/option>/g) ?? []).map(textOf)

describe('ConfigTemplatesTab', () => {
  it('bietet ohne Datei-Vorlagen an, die Vorgaben anzulegen, und öffnet die erste Vorgabe', async () => {
    const html = await render()
    expect(html).toContain('<div class="config-templates">')
    expect(html).toContain('<p class="templates-intro">Jede Vorlage ist eine Datei:')
    const seed = element(html, '<section class="seed"', '</section>')
    expect(seed).toContain('<p id="templates-seed-heading" class="seed-text">Noch keine Vorlage liegt als Datei vor;')
    expect(textOf(seed)).toContain('Vorlagen anlegen …')
    expect(seed).not.toContain('seed-choice')
    const list = items(html)
    expect(list.length).toBeGreaterThan(0)
    expect(list.every((item) => item.includes('>Vorgabe</span>'))).toBe(true)
    expect(list[0]).toContain('aria-current="true"')
    expect(list[1]).not.toContain('aria-current')
    expect(html).not.toContain('class="list-note"')
    expect(html).not.toContain('class="invalid"')
    expect(html).toContain('<p class="note quiet">Eingebaute Vorgabe. Speichern legt sie als Datei an.</p>')
    expect(textOf(element(html, '<div class="file-row">', '</code>'))).toMatch(
      /^Datei \(Benutzerdaten\)\/templates\/.+\.md$/
    )
    expect(textOf(element(html, '<div class="file-row">', '</div>'))).not.toContain('Vorlage löschen')
  })

  it('listet Datei-Vorlagen mit Herkunft, Standard und Einstiegen; eine verdeckte Repo-Vorlage sagt es', async () => {
    const html = await render({
      repo: [
        template('a', { name: 'Alpha', entries: ['ticket', 'new-ticket'], defaults: ['ticket'] }),
        template('b', { name: 'Beta', entries: [] })
      ],
      local: [template('a', { origin: 'local', name: 'Alpha' })]
    })
    expect(html).not.toContain('<section class="seed"')
    const list = items(html)
    expect(textOf(list[0]!)).toBe('Alpha Repo Ticket, Neues Ticket · von lokaler Vorlage überschrieben')
    expect(list[0]).toContain('aria-current="true"')
    expect(list[0]).not.toContain('chip standard')
    expect(list[0]).toContain(
      '<span class="chip" title="Liegt im Repository unter .minimap/templates/ und gilt für alle im Team.">Repo</span>'
    )
    expect(list[1]).toContain('<span class="chip standard" title="Standard für Ticket">Standard</span>')
    expect(textOf(list[1]!)).toBe('Alpha Standard Lokal Ticket')
    // Nach Namen: „Automatisch umsetzen“ (Vorgabe für auto-ticket) steht vor „Beta“.
    expect(textOf(list[2]!)).toBe('Automatisch umsetzen Standard Vorgabe Autopilot: Ticket')
    expect(textOf(list[3]!)).toBe('Beta Repo nirgends angeboten')
    expect(html).toContain(
      '<p class="list-note">Vorgaben gelten nur noch für Einstiege, die keine Datei-Vorlage anbietet.</p>'
    )
    // Im Editor: die verdeckte Repo-Vorlage, mit Hinweis und „Vorlage löschen“.
    expect(html).toContain(
      '<p class="note quiet">Für dich gilt die lokale Vorlage gleicher ID. Andere im Team sehen diese hier.</p>'
    )
    expect(html).not.toContain('Eingebaute Vorgabe.')
    expect(html).toContain('value="Alpha"')
    expect(html).toContain('<code class="path">.minimap/templates/a.md</code>')
    expect(textOf(element(html, '<div class="file-row">', '</div>'))).toContain('Vorlage löschen')
    expect(html).toContain('>Prompt a</textarea>')
  })

  it('zeigt je Einstieg eine Zeile mit Angebot und Standard', async () => {
    const html = await render({
      repo: [template('a', { name: 'Alpha', entries: ['ticket', 'new-ticket'], defaults: ['ticket'] })]
    })
    const rows = entryRows(html)
    expect(rows).toHaveLength(12)
    expect(textOf(rows[9]!)).toContain('Prototyp erstellen')
    // Die Einstiege des Autopiloten stehen zuletzt, die übrigen behalten ihre Folge.
    expect(textOf(rows[10]!)).toContain('Autopilot: Ticket')
    expect(textOf(rows[11]!)).toContain('Autopilot: Bug-Ticket')
    expect(rows[0]).toMatch(/class="[^"]*\bon\b/)
    expect(rows[0]).toContain('<span class="chip standard">Standard</span>')
    expect(rows[0]).toContain('<input type="checkbox" checked aria-label=')
    expect(rows[1]).not.toMatch(/class="[^"]*\bon\b/)
    expect(textOf(rows[1]!)).toContain('nicht angeboten')
    expect(rows[2]).toMatch(/class="[^"]*\bon\b/)
    expect(rows[2]).not.toContain('chip standard')
    expect(textOf(rows[2]!)).toContain('Standard, weil keine andere markiert ist')
    expect(rows[2]).toContain(
      '<button type="button" class="link" aria-label="Für „Neues Ticket“ zum Standard machen">Zum Standard machen</button>'
    )
  })

  it('bietet als Zielspalte den Workflow, „Spalte bleibt“, die offenen Spalten und eine unbekannte an', async () => {
    const known = await render({ repo: [template('a')] })
    const selects = (html: string): string[] =>
      element(html, '<div class="pair">', '</textarea>').match(/<select[\s\S]*?<\/select>/g) ?? []
    expect(options(selects(known)[0]!)).toEqual([
      'wie Workflow (Bauen)',
      'Spalte bleibt',
      'Eingang',
      'Klären',
      'Bereit',
      'Bauen',
      'Nachprüfen'
    ])
    expect(options(selects(known)[1]!)).toEqual(['Im Repo (für alle)', 'Lokal (nur für mich)'])
    const unknown = await render({ repo: [template('a', { target: 'weg' })] })
    expect(options(selects(unknown)[0]!).at(-1)).toBe('weg (gibt es nicht, wie Workflow)')
  })

  it('nennt Dateien, die nicht taugen, mit ihrem Pfad', async () => {
    const html = await render({
      repo: [template('a')],
      invalid: [
        { origin: 'repo', file: 'kaputt.md' },
        { origin: 'local', file: 'alt.md' }
      ] as TemplateLists['invalid']
    })
    const invalid = element(html, '<section class="invalid"', '</section>')
    expect(invalid).toContain('<h3 id="templates-invalid-heading">Dateien, die nicht taugen</h3>')
    expect(invalid).toContain('<code>.minimap/templates/kaputt.md</code>')
    expect(invalid).toContain('<code>(Benutzerdaten)/templates/alt.md</code>')
    expect(invalid).toContain('<small>Sie fehlen in der Auswahl:')
  })
})
