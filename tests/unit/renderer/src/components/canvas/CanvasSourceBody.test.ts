import { flushPromises } from '@vue/test-utils'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { defineComponent, h, provide } from 'vue'
import { mountWithApp } from '@tests/unit/mount'
import { entryPath, sessionIdFrom, type SessionId } from '@src/shared/brands'
import type { CanvasNode } from '@src/shared/canvas/model'
import type { FilePreview } from '@src/shared/explorer'
import type { Session } from '@src/shared/session'
import type { Ticket, WorkflowSnapshot } from '@src/shared/workflow/model'
import { canvasContextKey, type CanvasContext } from '@src/renderer/src/composables/use-canvas-context'
import CanvasSessionBody from '@src/renderer/src/components/canvas/CanvasSessionBody.vue'
import CanvasTicketBody from '@src/renderer/src/components/canvas/CanvasTicketBody.vue'
import { useSessionsStore } from '@src/renderer/src/stores/sessions'
import { useViewOpenStore } from '@src/renderer/src/stores/view-open'
import { useWorkflowNavigationStore } from '@src/renderer/src/stores/workflow-navigation'
import { useWorkflowStateStore } from '@src/renderer/src/stores/workflow-state'

// Ticket- und Sessionkarten lesen nur die Stores des Fensters und öffnen nur auf Klick (whiteboard-canvas/04).

const PATH = '.scratch/demo/issues/04-quellen.md'
const ticket = (extra: Partial<Ticket> = {}): Ticket =>
  ({
    path: entryPath(PATH),
    feature: 'demo',
    number: '04',
    title: 'Quellen verknüpfen',
    status: 'ready-for-agent',
    ...extra
  }) as Ticket
const snapshot = (tickets: Ticket[], rest: Partial<WorkflowSnapshot> = {}): WorkflowSnapshot => ({
  root: '.scratch',
  features: [],
  tickets,
  unreadable: [],
  ...rest
})
const ID = 'abcdef12-3456'
const session = (extra: Partial<Session> = {}): Session => ({
  id: sessionIdFrom(ID) as SessionId,
  cwd: '/p',
  lastActivity: 0,
  archived: false,
  title: 'Umsetzung',
  status: 'running',
  location: 'nowhere',
  ...extra
})

const opened: { unmount(): void }[] = []
afterEach(() => {
  for (const wrapper of opened.splice(0)) wrapper.unmount()
  vi.restoreAllMocks()
})

/** Zwei Karten nebeneinander, wie zwei Vorschauen derselben Quelle. */
function mountCards(render: () => ReturnType<typeof h>[], file: FilePreview | undefined = undefined) {
  const context = { file: () => file, resolved: (path: string) => path } as unknown as CanvasContext
  const Host = defineComponent({
    setup() {
      provide(canvasContextKey, context)
      return () => h('div', render())
    }
  })
  const mounted = mountWithApp(Host, { attach: true })
  opened.push(mounted.wrapper)
  return mounted
}

const fileNode: CanvasNode = {
  id: 't',
  type: 'file',
  file: PATH,
  x: 0,
  y: 0,
  width: 300,
  height: 150,
  minimap: { ref: { kind: 'ticket' } }
}
const ticketCards = (file?: FilePreview) =>
  mountCards(() => [h(CanvasTicketBody, { node: fileNode }), h(CanvasTicketBody, { node: fileNode })], file)

describe('Ticketkarte', () => {
  it('zeigt Nummer, Titel und Statuswort und folgt jeder Änderung in allen Karten', async () => {
    const { wrapper } = ticketCards()
    const state = useWorkflowStateStore()
    expect(wrapper.findAll('.source-state').map((one) => one.text())).toEqual(['Wird gelesen …', 'Wird gelesen …'])
    state.snapshot = snapshot([ticket()])
    await flushPromises()
    const card = wrapper.findAll('.source')[0]!
    expect(card.get('.source-kind').text()).toBe('Ticket #04')
    expect(card.get('.source-title').text()).toBe('Quellen verknüpfen')
    expect(wrapper.findAll('.source-status').map((one) => one.text())).toEqual(['bereit für Agent', 'bereit für Agent'])
    state.snapshot = snapshot([ticket({ status: 'claimed', title: 'Neu' })])
    await flushPromises()
    expect(wrapper.findAll('.source-status').map((one) => one.text())).toEqual(['in Arbeit', 'in Arbeit'])
    expect(wrapper.findAll('.source-title').map((one) => one.text())).toEqual(['Neu', 'Neu'])
  })

  it('öffnet das Ticket nur auf Klick, ein verschobenes an seinem neuen Ort', async () => {
    const { wrapper } = ticketCards()
    const open = vi.spyOn(useWorkflowNavigationStore(), 'openTicket').mockImplementation(() => undefined)
    const moved = ticket({ path: entryPath('.scratch/demo/issues/04-quellen-und-vorschau.md') })
    useWorkflowStateStore().snapshot = snapshot([moved])
    await flushPromises()
    expect(open).not.toHaveBeenCalled()
    const card = wrapper.findAll('.source')[0]!
    expect(card.get('.source-state').text()).toBe('Verschoben')
    await card.get('.source-title').trigger('click')
    expect(open).toHaveBeenCalledWith('.scratch/demo/issues/04-quellen-und-vorschau.md')
  })

  it('zeigt fehlende und unzugängliche Tickets als Wort und öffnet sie nicht', async () => {
    const missing = ticketCards({ kind: 'unavailable', reason: 'missing' })
    useWorkflowStateStore().snapshot = snapshot([])
    await flushPromises()
    expect(missing.wrapper.get('.source-state').text()).toBe('Quelle fehlt')
    expect(missing.wrapper.get('.source-title').text()).toBe('04-quellen.md')
    expect(missing.wrapper.get('.source-title').attributes('disabled')).toBeDefined()

    const denied = ticketCards({ kind: 'unavailable', reason: 'outside' })
    await flushPromises()
    expect(denied.wrapper.get('.source-state').text()).toBe('Kein Zugriff')
  })
})

describe('Sessionkarte', () => {
  const sessionCards = () => mountCards(() => [h(CanvasSessionBody, { id: ID }), h(CanvasSessionBody, { id: ID })])

  it('zeigt Titel und Statuswort und folgt dem Stand der Session in allen Karten', async () => {
    const { wrapper } = sessionCards()
    const sessions = useSessionsStore()
    sessions.sessions = [session()]
    await flushPromises()
    expect(wrapper.findAll('.source-title').map((one) => one.text())).toEqual(['Umsetzung', 'Umsetzung'])
    expect(wrapper.findAll('.source-status').map((one) => one.text())).toEqual(['läuft', 'läuft'])
    sessions.sessions = [session({ status: 'needs-you', title: undefined })]
    await flushPromises()
    expect(wrapper.findAll('.source-status').map((one) => one.text())).toEqual(['braucht dich', 'braucht dich'])
    expect(wrapper.get('.source-title').text()).toBe('Session abcdef12')
  })

  it('startet nichts: Öffnen zeigt eine ruhende Session nur zum Lesen', async () => {
    const { wrapper, api } = sessionCards()
    const show = vi.spyOn(useViewOpenStore(), 'showAlone').mockResolvedValue(false)
    useSessionsStore().sessions = [session({ status: 'ended' })]
    await flushPromises()
    expect(show).not.toHaveBeenCalled()
    await wrapper.get('.source-title').trigger('click')
    await flushPromises()
    expect(show).toHaveBeenCalledWith({ kind: 'session', id: ID, reading: true })
    expect(api.terminal.attach).not.toHaveBeenCalled()
    expect(api.terminal.showElsewhere).not.toHaveBeenCalled()
  })

  it('zeigt eine fehlende Session als Wort und öffnet sie nicht', async () => {
    const { wrapper } = sessionCards()
    useSessionsStore().sessions = []
    await flushPromises()
    expect(wrapper.get('.source-state').text()).toBe('Quelle fehlt')
    expect(wrapper.get('.source-title').attributes('disabled')).toBeDefined()
  })
})
