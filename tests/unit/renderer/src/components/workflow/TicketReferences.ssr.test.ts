import { createPinia, setActivePinia, type Pinia } from 'pinia'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { Ticket } from '../../../../../../src/shared/workflow/model'
import { useMessages } from '../../../../../../src/renderer/src/composables/use-i18n'
import { useDragStore } from '../../../../../../src/renderer/src/stores/drag'
import { renderHtml } from '../render.testutil'
import TicketReferences from '../../../../../../src/renderer/src/components/workflow/TicketReferences.vue'

// Die Brücke zum Hauptprozess: Nur die Frage, welche Referenzen es gibt, wird beim Rendern gestellt.
vi.mock('../../../../../../src/renderer/src/app/api', () => ({
  api: new Proxy({}, { get: () => new Proxy({}, { get: () => vi.fn(() => Promise.resolve({})) }) })
}))

function ticket(references: string[] = []): Ticket {
  return {
    path: '.scratch/alpha/issues/01-t.md',
    feature: 'alpha',
    number: '01',
    title: 'T',
    description: '',
    type: 'task',
    status: 'ready-for-agent',
    statusText: '',
    stage: '',
    blockedBy: [],
    criteria: [],
    references,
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
const t = useMessages()

let pinia: Pinia
beforeEach(() => {
  pinia = createPinia()
  setActivePinia(pinia)
})

const render = (references: string[], readOnly = false, busy = false): Promise<string> =>
  renderHtml(TicketReferences, { ticket: ticket(references), readOnly, busy }, (app) => app.use(pinia))

describe('TicketReferences', () => {
  it('zeigt ohne Referenzen keine Liste, aber die Ablage mit „Datei auswählen“ und „Pfad eingeben“', async () => {
    const html = await render([])
    expect(html).toMatch(/<section class="section references-section" aria-labelledby="ticket-references">/)
    expect(html).toContain(`<h3 id="ticket-references">${t.value.workflow.ticket.references}</h3>`)
    expect(html).toContain(`<small class="count">${t.value.workflow.ticket.referenceCount(0)}</small>`)
    expect(html).not.toContain('class="rows references"')
    expect(html).toContain('<div class="dropzone">')
    expect(html).toContain(`<span>${t.value.workflow.ticket.dropHere}</span>`)
    expect(html).toContain(t.value.workflow.ticket.chooseFile)
    expect(html).toContain(
      `<button type="button" class="button quiet">${t.value.workflow.ticket.enterPathToggle}</button>`
    )
    expect(html).not.toContain('class="manual"')
  })

  it('listet Referenzen mit Öffnen und Entfernen; „busy“ sperrt das Entfernen', async () => {
    const html = await render(['src/a.ts', 'docs/b.md'], false, true)
    expect(html).toContain(`<small class="count">${t.value.workflow.ticket.referenceCount(2)}</small>`)
    expect(html).toContain('<ul class="rows references">')
    expect(html.match(/<li class="">|<li>/g)).toHaveLength(2)
    expect(html).toContain(
      `<button type="button" class="text-button reference" title="${t.value.workflow.ticket.openReference('src/a.ts')}">`
    )
    expect(html).toContain('<span class="mono">src/a.ts</span>')
    expect(html).toContain('<span class="mono">docs/b.md</span>')
    const remove = t.value.workflow.ticket.removeReference('docs/b.md')
    expect(html).toContain(
      `<button type="button" class="icon-button row-action" aria-label="${remove}" title="${remove}" disabled>`
    )
    expect(html).not.toContain('missing-tag')
  })

  it('zeigt nur gelesen weder Entfernen noch Ablage', async () => {
    const html = await render(['src/a.ts'], true)
    expect(html).toContain('<span class="mono">src/a.ts</span>')
    expect(html).not.toContain('row-action')
    expect(html).not.toContain('dropzone')
  })

  it('macht den Abschnitt bereit, solange eine Datei gezogen wird, nur zum Bearbeiten', async () => {
    useDragStore().dragging = 'file'
    expect(await render([])).toMatch(/<section class="section references-section armed"/)
    expect(await render([], true)).toMatch(/<section class="section references-section" /)
  })
})
