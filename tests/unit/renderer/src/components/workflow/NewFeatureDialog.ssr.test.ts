import { createPinia, setActivePinia } from 'pinia'
import { describe, expect, it, vi } from 'vitest'
import { defaultConfig } from '../../../../../../src/shared/workflow/config'
import { useWorkflowStore } from '../../../../../../src/renderer/src/stores/workflow'
import { renderHtml } from '../render.testutil'
import NewFeatureDialog from '../../../../../../src/renderer/src/components/workflow/NewFeatureDialog.vue'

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

const escape = (text: string): string => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')

/** Ein Starttag mit diesen Attributen in beliebiger Folge (`checked`, `disabled` auch ohne Wert). */
function tag(name: string, ...attributes: string[]): RegExp {
  const each = attributes.map((one) => `(?=[^>]* ${escape(one)}[ >])`).join('')
  return new RegExp(`<${name}${each}[^>]*>`)
}

/** `session`: Vorgabe „Gleich eine Session starten“ in der Konfiguration; ohne Konfiguration gilt der Basisordner des Stands. */
function render(session: boolean | undefined): Promise<string> {
  const pinia = createPinia()
  setActivePinia(pinia)
  const workflow = useWorkflowStore()
  workflow.snapshot = { root: 'docs/features', features: [], tickets: [], unreadable: [] }
  if (session !== undefined)
    workflow.config = { ...defaultConfig(titles, 'P', 'F', 'B'), root: 'plan', featureSession: session }
  return renderHtml(NewFeatureDialog, {}, (app) => app.use(pinia))
}

/** Der Fuß des Dialogs mit seinen Knöpfen. */
const actions = (html: string): string => html.slice(html.indexOf('class="dialog-actions"'))

describe('NewFeatureDialog', () => {
  it('zeigt Name, Ordnername mit Hinweis und das Ergebnis im Basisordner der Konfiguration', async () => {
    const html = await render(false)
    expect(html).toMatch(/<h1 id="[^"]+">Neues Feature<\/h1>/)
    expect(html).toMatch(tag('input', 'type="text"', 'maxlength="80"', 'required', 'autofocus'))
    expect(html).toMatch(
      tag(
        'input',
        'type="text"',
        'maxlength="40"',
        'spellcheck="false"',
        'aria-describedby="feature-slug-hint feature-result"'
      )
    )
    expect(html).not.toMatch(tag('input', 'aria-invalid="true"'))
    expect(html).toContain('<small id="feature-slug-hint">Kleinbuchstaben, Ziffern und Bindestriche</small>')
    expect(html).toContain('<p id="feature-result" class="path">plan/…/spec.md · issues/</p>')
    expect(html).toMatch(tag('textarea', 'rows="3"', 'maxlength="2000"'))
    expect(html).not.toContain('role="alert"')
  })

  it('nimmt ohne Konfiguration den Basisordner des gelesenen Stands', async () => {
    expect(await render(undefined)).toContain(
      '<p id="feature-result" class="path">docs/features/…/spec.md · issues/</p>'
    )
  })

  it('ohne Session: Hinweis auf Ordner und spec.md, ein gesperrter Knopf „Feature anlegen“', async () => {
    const html = await render(false)
    expect(html).toMatch(tag('input', 'type="checkbox"', 'aria-describedby="feature-session-hint"'))
    expect(html).not.toMatch(tag('input', 'type="checkbox"', 'checked'))
    expect(html).toMatch(
      /<small id="feature-session-hint" class="toggle-hint">Legt den Ordner mit spec\.md \(Name und Beschreibung\) und issues\/ an\.[^<]*<\/small>/
    )
    const footer = actions(html)
    expect(footer).not.toContain('side-action')
    expect(footer).toMatch(tag('button', 'type="submit"', 'class="button primary"', 'disabled'))
    expect(footer).toMatch(/Feature anlegen\s*<kbd>/)
    expect(footer).not.toContain('Anlegen +')
  })

  it('mit Session: Hinweis auf „Erstes Konzept“ und Split-Button mit der Standard-Vorlage', async () => {
    const html = await render(true)
    expect(html).toMatch(tag('input', 'type="checkbox"', 'checked'))
    expect(html).toMatch(
      /<small id="feature-session-hint" class="toggle-hint">Legt das Ticket „Erstes Konzept“ an[^<]*<\/small>/
    )
    const footer = actions(html)
    expect(footer).toMatch(tag('button', 'type="submit"', 'class="button primary main"', 'disabled'))
    expect(footer).toMatch(
      /<button(?=[^>]* type="submit")[^>]* title="Session mit der Vorlage „[^"]+“ starten\. Alt\+Klick: mit Optionen"/
    )
    // Der Knopf steht im Slot von TemplateSplitButton; `<kbd` ohne `>`, weil die Slot-Kennung dort einen Rest lässt.
    expect(footer).toMatch(/Anlegen \+ [^<]+<kbd/)
    expect(footer).not.toContain('Feature anlegen')
  })
})
