import { createPinia, setActivePinia } from 'pinia'
import { describe, expect, it, vi } from 'vitest'
import type { Feature, Ticket } from '../../../../../../src/shared/workflow/model'
import { useWorkflowStore } from '../../../../../../src/renderer/src/stores/workflow'
import { renderHtml } from '../render.testutil'
import EditFeatureDialog from '../../../../../../src/renderer/src/components/workflow/EditFeatureDialog.vue'

// Die Brücke zum Hauptprozess: Beim Rendern auf dem Server ruft niemand sie auf.
vi.mock('../../../../../../src/renderer/src/app/api', () => ({
  api: new Proxy({}, { get: () => new Proxy({}, { get: () => vi.fn() }) })
}))

function feature(fields: Partial<Feature> = {}): Feature {
  return {
    id: 'alpha',
    path: '.scratch/alpha',
    title: 'Alpha',
    description: 'Erste Stufe',
    hasSpec: true,
    hasMap: false,
    hasIssues: true,
    sunset: false,
    sunsetReason: '',
    epic: '',
    specHash: '',
    ...fields
  }
}

function ticket(number: string, fields: Partial<Ticket> = {}): Ticket {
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
    hash: '',
    ...fields
  }
}

function render(own: Feature, tickets: Ticket[] = []): Promise<string> {
  const pinia = createPinia()
  setActivePinia(pinia)
  const workflow = useWorkflowStore()
  workflow.snapshot = { root: '.scratch', features: [own], tickets, unreadable: [] }
  workflow.featureId = own.id
  return renderHtml(EditFeatureDialog, {}, (app) => app.use(pinia))
}

/** Ein Starttag mit diesen Attributen in beliebiger Folge (`checked`, `disabled` auch ohne Wert). */
function tag(name: string, ...attributes: string[]): RegExp {
  const each = attributes.map((one) => `(?=[^>]* ${one.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}[ >])`).join('')
  return new RegExp(`<${name}${each}[^>]*>`)
}

/** Der Fuß des Dialogs mit seinen Knöpfen. */
const actions = (html: string): string => html.slice(html.indexOf('class="dialog-actions"'))

describe('EditFeatureDialog', () => {
  it('füllt Name, Beschreibung und Ordner aus dem Feature', async () => {
    const html = await render(feature())
    expect(html).toContain('Feature bearbeiten')
    expect(html).toMatch(tag('input', 'type="text"', 'maxlength="80"', 'required', 'autofocus', 'value="Alpha"'))
    expect(html).toContain('<textarea rows="4" maxlength="2000">Erste Stufe</textarea>')
    expect(html).toContain('<p class="path">.scratch/alpha/</p>')
    expect(html).not.toContain('class="revive"')
    expect(html).not.toContain('role="alert"')
  })

  it('bietet bei einem aktiven Feature „Feature einstellen“ an und sperrt Speichern ohne Änderung', async () => {
    const footer = actions(await render(feature()))
    expect(footer).toMatch(/<button type="button" class="button side-action">/)
    expect(footer).toContain('Feature einstellen')
    expect(footer).toMatch(/<button type="submit" class="button primary" disabled title="Nichts geändert\.?">/)
    expect(footer).toContain('Speichern')
    expect(footer).toContain('<kbd>Esc</kbd>')
  })

  it('sperrt „Feature einstellen“, solange etwas ungespeichert ist, und lässt speichern', async () => {
    // Der Name im Feld ist der gespeicherte ohne Leerraum: Das zählt als Änderung.
    const footer = actions(await render(feature({ title: 'Alpha ' })))
    expect(footer).toMatch(/<button type="button" class="button side-action" disabled title="[^"]+">/)
    expect(footer).toMatch(/<button type="submit" class="button primary">/)
  })

  it('zeigt bei einem eingestellten Feature Grund und Wiederbeleben samt Tickets, ohne „Feature einstellen“', async () => {
    const html = await render(feature({ sunset: true, sunsetReason: 'Überholt' }), [
      ticket('01', { status: 'wontfix', sunsetFrom: 'ready-for-agent' }),
      ticket('02', { status: 'wontfix', sunsetFrom: 'needs-info' }),
      ticket('03')
    ])
    expect(html).toContain('<section class="revive" aria-labelledby="edit-feature-sunset">')
    expect(html).toMatch(/<p id="edit-feature-sunset" class="state">[^<]*Überholt[^<]*<\/p>/)
    expect(html).toMatch(tag('input', 'type="checkbox"', 'aria-describedby="edit-feature-restore-hint"', 'checked'))
    expect(html).toContain('2 Tickets')
    expect(html).toContain('<small id="edit-feature-restore-hint">')
    expect(html).toMatch(/<div class="revive-action">\s*<button type="button" class="button">/)
    expect(html).not.toContain('class="error-row"')
    expect(actions(html)).not.toContain('side-action')
  })

  it('sagt beim Wiederbeleben ohne zurückzusetzende Tickets, dass keine da sind', async () => {
    const html = await render(feature({ sunset: true }), [ticket('01')])
    expect(html).not.toContain('type="checkbox"')
    expect(html).not.toContain('edit-feature-restore-hint')
    expect(html).toMatch(/<section class="revive"[^>]*>[\s\S]*<small>[^<]+<\/small>[\s\S]*class="revive-action"/)
  })
})
