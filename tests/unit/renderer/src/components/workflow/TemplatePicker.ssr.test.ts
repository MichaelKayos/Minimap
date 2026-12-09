import { createPinia, setActivePinia } from 'pinia'
import { describe, expect, it, vi } from 'vitest'
import { defaultConfig } from '../../../../../../src/shared/workflow/config'
import type { Ticket } from '../../../../../../src/shared/workflow/model'
import type { PromptSubject } from '../../../../../../src/shared/workflow/prompt'
import type { SessionTemplate } from '../../../../../../src/shared/workflow/templates'
import { useWorkflowStore } from '../../../../../../src/renderer/src/stores/workflow'
import { renderHtml } from '../render.testutil'
import TemplatePicker from '../../../../../../src/renderer/src/components/workflow/TemplatePicker.vue'

// Die Brücke zum Hauptprozess: Beim Rendern auf dem Server ruft niemand sie auf.
vi.mock('../../../../../../src/renderer/src/app/api', () => ({
  api: new Proxy({}, { get: () => new Proxy({}, { get: () => vi.fn() }) })
}))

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
    entries: ['ticket', 'session'],
    defaults: [],
    prompt: `Prompt ${id}`,
    ...fields
  }
}

const ticket: Ticket = {
  path: '.scratch/alpha/issues/04-vier.md',
  feature: 'alpha',
  number: '04',
  title: 'Vier',
  description: '',
  type: 'task',
  status: 'ready-for-agent',
  statusText: '',
  stage: '',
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
  hash: '',
  images: []
} as unknown as Ticket

function render(
  props: Record<string, unknown>,
  repo: SessionTemplate[],
  local: SessionTemplate[] = []
): Promise<string> {
  const pinia = createPinia()
  setActivePinia(pinia)
  const workflow = useWorkflowStore()
  workflow.config = defaultConfig(titles, 'P', 'F', 'B')
  workflow.templateLists = { repo, local, invalid: [] }
  return renderHtml(TemplatePicker, props, (app) => app.use(pinia))
}

/** Die Optionen der Liste, je als HTML von `<label` bis `</label>`. */
const options = (html: string): string[] =>
  html.match(/<label class="[^"]*template-option[^"]*">[\s\S]*?<\/label>/g) ?? []

describe('TemplatePicker', () => {
  it('zeigt Vorlagen mit Herkunft, Standard und Beschreibung und wählt den Standard vor', async () => {
    const subject: PromptSubject = { kind: 'ticket', ticket, feature: undefined }
    const html = await render(
      { entry: 'ticket', subject, context: 'Für #04 Vier' },
      [template('a', { description: 'Erste' }), template('b', { defaults: ['ticket'], target: 'verify' })],
      [template('c', { origin: 'local' })]
    )
    expect(html).toContain('<h1')
    expect(html).toContain('Session mit Vorlage starten</h1>')
    expect(html).toContain('<p class="hint">Für #04 Vier</p>')
    const list = options(html)
    expect(list).toHaveLength(3)
    expect(list[0]).toContain('<span class="option-name">a</span>')
    expect(list[0]).toContain(
      '<span class="chip" title="Liegt im Repository unter .minimap/templates/ und gilt für alle im Team.">Repo</span>'
    )
    expect(list[0]).not.toContain('chip standard')
    expect(list[0]).toContain('<span class="option-description">Erste</span>')
    expect(list[1]).toMatch(/^<label class="selected template-option">/)
    expect(list[1]).toContain(
      '<span class="option-name">b</span>\n<span class="chip standard">Standard</span>\n<span class="chip" title='
    )
    expect(list[1]).toContain('checked')
    expect(list[2]).toContain('>Lokal</span>')
    expect(list[2]).not.toContain('option-description')
    expect(html).toContain('<span class="path">.minimap/templates/b.md</span>')
    expect(html).toContain('<span> · Das Ticket wandert nach „Nachprüfen“.</span>')
    expect(html).toContain('<span class="caption">Prompt</span>')
    expect(html).toContain('>Prompt b</textarea>')
    expect(html).not.toContain('class="edited"')
    expect(html).toContain('<button type="button" class="button quiet side-action" disabled>Text zurücksetzen</button>')
    expect(html).not.toContain('with-options')
    expect(html).toMatch(/<button type="submit" class="button primary">[\s\S]*Session starten/)
  })

  it('bietet „Keine Vorlage“ zuerst und vorgewählt an, ohne Herkunft, mit dem Hinweis für mehrere Dateien', async () => {
    const html = await render(
      {
        entry: 'session',
        subject: { kind: 'session', file: 'a.md' },
        none: true,
        files: 2,
        title: 'Neue Session mit Vorlage',
        startLabel: 'Weiter',
        optionsLabel: 'Mit Optionen…'
      },
      [template('a')]
    )
    expect(html).toContain('Neue Session mit Vorlage</h1>')
    expect(html).not.toContain('class="hint"')
    const list = options(html)
    expect(list).toHaveLength(2)
    expect(list[0]).toMatch(/^<label class="selected template-option">/)
    expect(list[0]).not.toContain('class="chip')
    expect(list[0]).toContain('option-description')
    expect(list[1]).toContain('>Repo</span>')
    expect(html).not.toContain('class="path"')
    expect(html).not.toContain(' · ')
    expect(html).toMatch(
      /<button type="button" class="button with-options" title="[^"]+">\s*Mit Optionen…\s*<\/button>/
    )
    expect(html).toMatch(/<button type="submit" class="button primary">[\s\S]*Weiter/)
  })

  it('nennt bei einer eingebauten Vorlage keine Datei, sondern dass sie eingebaut ist', async () => {
    const html = await render(
      { entry: 'ticket', subject: { kind: 'ticket', ticket: { ...ticket, stage: 'build' }, feature: undefined } },
      []
    )
    const list = options(html)
    expect(list.length).toBeGreaterThan(0)
    expect(list[0]).toContain('>Vorgabe</span>')
    expect(html).toContain('<span>Eingebaut; liegt noch nicht als Datei vor.</span>')
    expect(html).not.toContain('class="path"')
  })
})
