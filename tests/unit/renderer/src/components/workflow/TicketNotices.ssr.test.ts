import { createPinia, setActivePinia, type Pinia } from 'pinia'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { Ticket } from '../../../../../../src/shared/workflow/model'
import { useMessages } from '../../../../../../src/renderer/src/composables/use-i18n'
import { useNoticesStore } from '../../../../../../src/renderer/src/stores/notices'
import { useWorkflowStore } from '../../../../../../src/renderer/src/stores/workflow'
import { renderHtml } from '../render.testutil'
import TicketNotices from '../../../../../../src/renderer/src/components/workflow/TicketNotices.vue'

// Die Brücke zum Hauptprozess: Beim Rendern auf dem Server ruft niemand sie auf.
vi.mock('../../../../../../src/renderer/src/app/api', () => ({
  api: new Proxy({}, { get: () => new Proxy({}, { get: () => vi.fn() }) })
}))

const path = '.scratch/alpha/issues/01-t.md'
const ticket = {
  path,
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
  hash: ''
} satisfies Ticket
const t = useMessages()

let pinia: Pinia
let workflow: ReturnType<typeof useWorkflowStore>
let notices: ReturnType<typeof useNoticesStore>
beforeEach(() => {
  pinia = createPinia()
  setActivePinia(pinia)
  workflow = useWorkflowStore()
  notices = useNoticesStore()
})

const render = (busy = false): Promise<string> => renderHtml(TicketNotices, { ticket, busy }, (app) => app.use(pinia))

describe('TicketNotices', () => {
  it('zeigt ohne Meldung, Änderung und Verknüpfung keinen Kasten', async () => {
    expect(await render()).not.toContain('class="notices"')
  })

  it('zeigt eine Änderung, die auf eine geänderte Datei traf, mit „Auf neuem Stand anwenden“ und „Datei ansehen“', async () => {
    workflow.pending = new Map([
      [path, { path, change: { kind: 'resolve' }, reason: 'changed', description: 'Schließen' }]
    ])
    const html = await render(true)
    expect(html).toContain('<div class="notices">')
    expect(html).toContain('<div class="ticket-notice error" role="alert">')
    expect(html).toContain(`<p>${t.value.workflow.pending.conflict('Schließen')}</p>`)
    expect(html).toMatch(
      new RegExp(`<button type="button" class="button" disabled>\\s*${t.value.workflow.pending.reapply}\\s*</button>`)
    )
    expect(html).toContain(`<button type="button" class="button quiet">${t.value.workflow.pending.discard}</button>`)
    expect(html).toContain(t.value.workflow.ticketDetails.viewFile)
  })

  it('bietet bei einer gescheiterten Änderung „Erneut speichern“ und kein „Datei ansehen“', async () => {
    workflow.pending = new Map([
      [path, { path, change: { kind: 'resolve' }, reason: 'failed', description: 'Schließen', message: 'EACCES' }]
    ])
    const html = await render()
    expect(html).toContain(t.value.workflow.pending.failed('Schließen', t.value.workflow.ticket.writeFailed('EACCES')))
    expect(html).toMatch(
      new RegExp(`<button type="button" class="button">\\s*${t.value.workflow.pending.retry}\\s*</button>`)
    )
    expect(html).not.toContain(t.value.workflow.ticketDetails.viewFile)
  })

  it('zeigt je gescheiterter Verknüpfung dieses Tickets einen Kasten', async () => {
    workflow.failedLinks = [
      { sessionId: 's1', path },
      { sessionId: 's2', path },
      { sessionId: 's3', path: 'anderes.md' }
    ]
    const html = await render()
    expect(html.match(new RegExp(`<p>${t.value.workflow.ticket.linkFailed}</p>`, 'g'))).toHaveLength(2)
    expect(html.match(new RegExp(t.value.workflow.ticket.retryLink, 'g'))).toHaveLength(2)
    expect(html.match(new RegExp(t.value.workflow.ticketDetails.discardLink, 'g'))).toHaveLength(2)
  })

  it('sagt einen Erfolg höflich an, einen Fehler sofort und einen Hinweis neutral', async () => {
    notices.show({ kind: 'ticket', tone: 'success', text: 'Gespeichert', ttl: 0 })
    let html = await render()
    expect(html).toMatch(/<div class="(ticket-notice success|success ticket-notice)" role="status">/)
    expect(html).toContain('<p>Gespeichert</p>')
    expect(html).toContain(
      `class="icon-button dismiss" aria-label="${t.value.workflow.ticketDetails.dismiss}" title="${t.value.workflow.ticketDetails.dismiss}"`
    )
    expect(html).not.toContain('notice-action')

    notices.show({
      kind: 'ticket',
      tone: 'error',
      text: 'Kaputt',
      action: { kind: 'undoRemove', label: 'Nochmal', run: () => undefined },
      ttl: 0
    })
    html = await render()
    expect(html).toMatch(/<div class="(ticket-notice error|error ticket-notice)" role="alert">/)
    expect(html).toContain('<button type="button" class="text-button notice-action">Nochmal</button>')

    notices.show({ kind: 'ticket', tone: 'hint', text: 'Erst triagieren', ttl: 0 })
    html = await render()
    expect(html).toMatch(/<div class="(ticket-notice hint|hint ticket-notice)" role="status">/)
  })

  it('lässt eine Meldung weg, die nur wiederholt, was der Kasten zur Änderung sagt', async () => {
    workflow.pending = new Map([
      [path, { path, change: { kind: 'resolve' }, reason: 'changed', description: 'Schließen' }]
    ])
    notices.show({ kind: 'ticket', tone: 'error', text: t.value.workflow.pending.conflict('Schließen'), ttl: 0 })
    const html = await render()
    expect(html.match(/class="ticket-notice/g)).toHaveLength(1)
    expect(html).not.toContain('dismiss')
  })
})
