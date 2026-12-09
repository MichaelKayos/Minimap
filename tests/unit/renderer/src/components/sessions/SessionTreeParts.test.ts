import { describe, expect, it, vi } from 'vitest'
import type { Session } from '../../../../../../src/shared/session'
import type { TreeNode, TreeRow } from '../../../../../../src/renderer/src/sessions/session-tree'
import MarkedText from '../../../../../../src/renderer/src/components/explorer/MarkedText.vue'
import { renderHtml } from '../render.testutil'
import SessionTreeRow from '../../../../../../src/renderer/src/components/sessions/SessionTreeRow.vue'
import SessionTreeTip from '../../../../../../src/renderer/src/components/sessions/SessionTreeTip.vue'

vi.mock('../../../../../../src/renderer/src/app/api', () => ({ api: { host: { id: 'win32' } } }))

/** Ohne Leerraum-Unterschiede: Vue fasst Leerraum im Text zusammen. */
const squeeze = (html: string): string => html.replace(/\s+/g, ' ')

type SessionNode = Extract<TreeNode<Session>, { kind: 'session' }>
const sessionNode = (extra: Partial<Session> = {}): SessionNode => ({
  kind: 'session',
  key: 's:a',
  session: { id: 'a', status: 'needs-you', waitingFor: 'permission prompt', ...extra } as Session,
  title: 'Datei prüfen',
  hit: false,
  children: []
})
const row = (node: TreeNode<Session>, extra: Partial<TreeRow<Session>> = {}): TreeRow<Session> => ({
  node,
  depth: 0,
  position: 1,
  siblings: 1,
  ...extra
})

describe('MarkedText', () => {
  it('markiert die erste Stelle mit dem Gesuchten', async () => {
    expect(await renderHtml(MarkedText, { text: 'Datei prüfen', query: 'datei' })).toBe('<mark>Datei</mark> prüfen')
    expect(await renderHtml(MarkedText, { text: 'Datei prüfen', query: '' })).toBe('Datei prüfen')
  })
})

describe('SessionTreeRow', () => {
  it('markiert das Gesuchte im Titel einer Session', async () => {
    const html = squeeze(
      await renderHtml(SessionTreeRow, { row: row(sessionNode()), query: 'prüf', active: true, current: false })
    )
    expect(html).toContain('class="row kind-session status-needs-you" tabindex="0"')
    expect(html).toContain('<span class="title">Datei <mark>prüf</mark>en</span>')
  })

  it('markiert das Gesuchte im Titel eines Tickets, die Nummer bleibt', async () => {
    const ticket: TreeNode<Session> = {
      kind: 'ticket',
      key: 't:x.md',
      ticket: { path: 'x.md', number: '07', title: 'Baum zeigen' },
      needsYou: false,
      hit: true,
      children: [sessionNode()]
    }
    const html = squeeze(
      await renderHtml(SessionTreeRow, {
        row: row(ticket, { expanded: false }),
        query: 'baum',
        active: false,
        current: false
      })
    )
    expect(html).toContain(
      '<span class="title" title="07 Baum zeigen"> <span class="number">07</span> <span class="ticket-title"> <mark>Baum</mark> zeigen</span> </span> </li>'
    )
    expect(html).toContain('<path d="m8 5 5 5-5 5">')
  })
})

describe('SessionTreeTip', () => {
  it('zeigt Titel, Status, Grund, Subagents, letzte Nachricht und Hinweis', async () => {
    const node = sessionNode({ subagents: [{}, {}] as never, lastMessage: 'Darf ich?' })
    const html = squeeze(await renderHtml(SessionTreeTip, { node, top: 10, left: 20 }))
    expect(html).toMatch(
      /^<div id="session-tree-tip" class="tip" role="tooltip" style="top:10px;left:20px;"> <strong>Datei prüfen<\/strong> <span> <span class="status-needs-you status-word">braucht dich<\/span> · wartet auf deine Erlaubnis · 2 Subagents<\/span> <span class="last">„Darf ich\?“<\/span> <span class="hint">[^<]+<\/span> <\/div>$/
    )
  })

  it('lässt Grund, Subagents und Nachricht weg, wenn es sie nicht gibt', async () => {
    const node = sessionNode({ status: 'running', waitingFor: undefined })
    const html = squeeze(await renderHtml(SessionTreeTip, { node, top: 0, left: 8 }))
    expect(html).toContain('<span> <span class="status-running status-word">läuft</span> </span> <span class="hint">')
    expect(html).not.toContain('class="last"')
  })
})
