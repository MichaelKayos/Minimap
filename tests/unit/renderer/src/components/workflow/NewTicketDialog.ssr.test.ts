import { createPinia, setActivePinia } from 'pinia'
import { describe, expect, it, vi } from 'vitest'
import { defaultConfig } from '../../../../../../src/shared/workflow/config'
import type { Feature, Ticket } from '../../../../../../src/shared/workflow/model'
import { useWorkflowStore } from '../../../../../../src/renderer/src/stores/workflow'
import { renderHtml } from '../render.testutil'
import NewTicketDialog from '../../../../../../src/renderer/src/components/workflow/NewTicketDialog.vue'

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
const feature: Feature = {
  id: 'alpha',
  path: '.scratch/alpha',
  title: 'Alpha',
  description: '',
  hasSpec: true,
  hasMap: false,
  hasIssues: true,
  sunset: false,
  sunsetReason: '',
  epic: '',
  specHash: ''
}

function ticket(number: string): Ticket {
  return {
    path: `.scratch/alpha/issues/${number}-t.md`,
    feature: 'alpha',
    number,
    title: `T${number}`,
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
    hash: ''
  }
}

const escape = (text: string): string => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')

/** Ein Starttag mit diesen Attributen in beliebiger Folge (`checked`, `disabled` auch ohne Wert). */
function tag(name: string, ...attributes: string[]): RegExp {
  const each = attributes.map((one) => `(?=[^>]* ${escape(one)}[ >])`).join('')
  return new RegExp(`<${name}${each}[^>]*>`)
}

/** Der Wert eines Attributs im ersten Starttag, auf den `pattern` passt. */
function attribute(html: string, pattern: RegExp, name: string): string | undefined {
  const start = pattern.exec(html)?.[0] ?? ''
  return new RegExp(` ${name}="([^"]*)"`).exec(start)?.[1]
}

function render(props: { bug?: boolean }, session: boolean): Promise<string> {
  const pinia = createPinia()
  setActivePinia(pinia)
  const workflow = useWorkflowStore()
  workflow.config = { ...defaultConfig(titles, 'P', 'F', 'B'), ticketSession: session }
  workflow.snapshot = { root: '.scratch', features: [feature], tickets: [ticket('01'), ticket('07')], unreadable: [] }
  workflow.featureId = 'alpha'
  return renderHtml(NewTicketDialog, props, (app) => app.use(pinia))
}

/** Der Fuß des Dialogs mit seinen Knöpfen. */
const actions = (html: string): string => html.slice(html.indexOf('class="dialog-actions"'))
const submit = tag('button', 'type="submit"')

describe('NewTicketDialog: Ticket', () => {
  it('zeigt Titel, Ergebnis mit der nächsten Nummer, Typ ohne Bug und Beschreibung', async () => {
    const html = await render({}, false)
    expect(html).toMatch(/<h1 id="[^"]+">Neues Ticket<\/h1>/)
    expect(html).toMatch(
      tag('input', 'type="text"', 'maxlength="200"', 'required', 'autofocus', 'aria-describedby="new-ticket-result"')
    )
    expect(html).toContain('<p id="new-ticket-result" class="path">.scratch/alpha/issues/08-ticket.md</p>')
    expect(html).toMatch(tag('select', 'aria-describedby="new-ticket-type-hint"'))
    expect(html).not.toContain('value="bug"')
    expect(html).toMatch(tag('option', 'value="task"', 'selected'))
    expect(html).toMatch(/<small id="new-ticket-type-hint">[^<]+<\/small>/)
    expect(html).toMatch(tag('textarea', 'rows="4"', 'maxlength="5000"'))
    expect(html).not.toContain('new-bug-images-hint')
    expect(html).toContain('<p class="hint">Bekommt die nächste Nummer, Status needs-triage, Spalte „Eingang“.</p>')
    expect(html).not.toContain('role="alert"')
  })

  it('ohne Haken „Session starten“: ein Knopf „Ticket anlegen“, gesperrt, mit dem fehlenden Titel als Hinweis', async () => {
    const html = await render({}, false)
    expect(html).toMatch(tag('input', 'type="checkbox"'))
    expect(html).not.toMatch(tag('input', 'type="checkbox"', 'checked'))
    const footer = actions(html)
    expect(footer).not.toContain('new-ticket-missing')
    expect(footer).toMatch(tag('button', 'type="submit"', 'class="button primary"', 'disabled'))
    expect(attribute(footer, submit, 'title')).toBe('Noch leer: Titel')
    expect(attribute(footer, submit, 'aria-describedby')).toBeUndefined()
    expect(footer).toMatch(/Ticket anlegen\s*<kbd>/)
    expect(footer).toContain('<kbd>Esc</kbd>')
  })

  it('mit Haken: Split-Button „Anlegen +“ mit der Standard-Vorlage', async () => {
    const html = await render({}, true)
    expect(html).toMatch(tag('input', 'type="checkbox"', 'checked'))
    const footer = actions(html)
    expect(footer).toMatch(tag('button', 'type="submit"', 'class="button primary main"', 'disabled'))
    expect(attribute(footer, submit, 'title')).toBe('Noch leer: Titel')
    // Der Knopf steht im Slot von TemplateSplitButton; `<kbd` ohne `>`, weil die Slot-Kennung dort einen Rest lässt.
    expect(footer).toMatch(/Anlegen \+ Ticket bearbeiten\s*<kbd/)
  })
})

describe('NewTicketDialog: Bug', () => {
  it('fragt nach dem, was passiert, was passieren sollte, und den Schritten, ohne Typ', async () => {
    const html = await render({ bug: true }, false)
    expect(html).toMatch(/<h1 id="[^"]+">Neuer Bug<\/h1>/)
    expect(html).not.toContain('new-ticket-type-hint')
    expect(html).toMatch(tag('textarea', 'rows="3"', 'required', 'aria-describedby="new-bug-images-hint"'))
    expect(html).toMatch(tag('textarea', 'rows="2"', 'maxlength="5000"'))
    expect(html).toMatch(/<textarea(?=[^>]* rows="4")(?=[^>]* placeholder="[^"]+")[^>]*>/)
    expect(html).toContain('id="new-bug-images-hint"')
    expect(html).toContain('dazu Kriterien für die Behebung.</p>')
  })

  it('nennt im gesperrten Knopf Titel und „Was passiert“ als fehlend', async () => {
    const footer = actions(await render({ bug: true }, false))
    expect(attribute(footer, submit, 'title')).toBe('Noch leer: Titel, Was passiert')
    expect(footer).toMatch(/Bug anlegen\s*<kbd>/)
  })
})
