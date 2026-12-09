import { createPinia } from 'pinia'
import { describe, expect, it, vi } from 'vitest'
import type { Ticket } from '../../../../../../src/shared/workflow/model'
import { renderHtml } from '../render.testutil'
import TicketBrief from '../../../../../../src/renderer/src/components/workflow/TicketBrief.vue'

// Die Brücke zum Hauptprozess: Beim Rendern auf dem Server ruft niemand sie auf.
vi.mock('../../../../../../src/renderer/src/app/api', () => ({
  api: new Proxy({}, { get: () => new Proxy({}, { get: () => vi.fn() }) })
}))

function ticket(fields: Partial<Ticket> = {}): Ticket {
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

const render = (fields: Partial<Ticket>): Promise<string> =>
  renderHtml(TicketBrief, { ticket: ticket(fields) }, (app) => app.use(createPinia()))

describe('TicketBrief', () => {
  it('zeigt ohne Beschreibung und Abschnitte nichts', async () => {
    expect(await render({})).not.toContain('class="section brief"')
  })

  it('zeigt die Beschreibung als Auftrag mit der Überschrift-ID', async () => {
    const html = await render({ description: 'Tu es.' })
    expect(html).toContain('<section class="section brief" aria-labelledby="ticket-brief">')
    expect(html).toContain('<h3 id="ticket-brief">')
    expect(html).toContain('<p class="text">Tu es.</p>')
    expect(html.match(/class="block"/g)).toHaveLength(1)
  })

  it('lässt bei einem Bug den Auftrag weg, gibt die ID dem ersten Abschnitt und nummerierte Schritte als Liste', async () => {
    const html = await render({
      type: 'bug',
      description: 'Absturz',
      sections: [
        { heading: 'Was passiert', body: 'Absturz' },
        { heading: 'Leer', body: '  ' },
        { heading: 'Schritte zum Nachstellen', body: '1. Öffnen\n2. Klicken' }
      ]
    })
    expect(html.match(/class="block"/g)).toHaveLength(2)
    expect(html).toContain('<h3 id="ticket-brief">Was passiert</h3>')
    expect(html).toContain('<h3>Schritte zum Nachstellen</h3>')
    expect(html).toContain('<ol class="steps">')
    expect(html).toContain('<li>Öffnen</li>')
    expect(html).toContain('<li>Klicken</li>')
    expect(html).not.toContain('Leer')
  })

  it('nimmt Bilder aus dem Text und zeigt sie darunter', async () => {
    const html = await render({ description: 'Siehe\n\n![Screenshot 1](assets/01-t-1.png)\n\nEnde' })
    expect(html).toContain('<p class="text">Siehe\n\nEnde</p>')
    expect(html).toContain('<div class="images">')
    expect(html).not.toContain('![Screenshot 1]')
  })
})
