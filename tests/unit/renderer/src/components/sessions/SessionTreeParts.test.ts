import { describe, expect, it } from 'vitest'
import type { Session } from '@src/shared/session'
import type { TreeNode, TreeRow } from '@src/renderer/src/sessions/session-tree'
import MarkedText from '@src/renderer/src/components/sessions/MarkedText.vue'
import { renderHtml, squeeze } from '../render.testutil'
import SessionTreeRow from '@src/renderer/src/components/sessions/SessionTreeRow.vue'
import SessionTreeTip from '@src/renderer/src/components/sessions/SessionTreeTip.vue'
import { entryPath } from '@src/shared/brands'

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
    expect(html).toContain('class="row side-row kind-session status-needs-you" tabindex="0"')
    expect(html).toContain('<span class="title">Datei <mark>prüf</mark>en</span>')
  })

  it('markiert das Gesuchte im Titel eines Tickets, die Nummer bleibt', async () => {
    const ticket: TreeNode<Session> = {
      kind: 'ticket',
      key: 't:x.md',
      ticket: { path: entryPath('x.md'), number: '07', title: 'Baum zeigen' },
      activity: 'needs-you',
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
      '<span class="title"> <span class="number">07</span> <span class="ticket-title"> <mark>Baum</mark> zeigen</span> </span> <span class="dot status-dot group-dot status-needs-you" aria-hidden="true"> </span> </li>'
    )
    expect(html).toContain('<path d="m8 5 5 5-5 5">')
  })

  it('zeigt den Punkt einer Überschrift nur eingeklappt', async () => {
    const ticket: TreeNode<Session> = {
      kind: 'ticket',
      key: 't:x.md',
      ticket: { path: entryPath('x.md'), number: '07', title: 'Baum zeigen' },
      activity: 'running',
      hit: false,
      children: [sessionNode({ status: 'running' })]
    }
    const render = async (expanded: boolean) =>
      squeeze(
        await renderHtml(SessionTreeRow, { row: row(ticket, { expanded }), query: '', active: false, current: false })
      )
    expect(await render(false)).toContain('<span class="dot status-dot group-dot status-running" aria-hidden="true">')
    expect(await render(true)).not.toContain('class="dot')
  })
})

describe('SessionTreeRow: eingeklappte Session mit Kindern', () => {
  const parent = (): TreeNode<Session> => ({
    ...sessionNode({ status: 'running' }),
    children: [{ ...sessionNode({ status: 'needs-you' }), key: 's:kind' }]
  })
  const render = async (expanded: boolean) =>
    squeeze(
      await renderHtml(SessionTreeRow, { row: row(parent(), { expanded }), query: '', active: false, current: false })
    )

  it('zeigt eingeklappt das Dringendste samt Kindern, damit ein wartendes Kind nicht verschwindet', async () => {
    expect(await render(false)).toContain('<span class="dot status-dot group-dot status-needs-you" aria-hidden="true">')
  })

  it('zeigt aufgeklappt ihren eigenen Punkt', async () => {
    const html = await render(true)
    expect(html).toContain('<span class="dot status-dot" aria-hidden="true">')
    expect(html).not.toContain('group-dot')
  })
})

describe('SessionTreeTip', () => {
  it('zeigt Titel, Status, Grund, Subagents und letzte Nachricht, ohne Erklärtext', async () => {
    const node = sessionNode({ subagents: [{}, {}] as never, lastMessage: 'Darf ich?' })
    const html = squeeze(await renderHtml(SessionTreeTip, { node, top: 10, left: 20 }))
    expect(html).toMatch(
      /^<div id="session-tree-tip" class="tip" role="tooltip" style="top:10px;left:20px;"> <strong>Datei prüfen<\/strong> <span> <span class="status-needs-you status-word">braucht dich<\/span> · wartet auf deine Erlaubnis · 2 Subagents<\/span> <span class="last">„Darf ich\?“<\/span> <\/div>$/
    )
  })

  it('lässt Grund, Subagents und Nachricht weg, wenn es sie nicht gibt', async () => {
    const node = sessionNode({ status: 'running', waitingFor: undefined })
    const html = squeeze(await renderHtml(SessionTreeTip, { node, top: 0, left: 8 }))
    expect(html).toContain('<span> <span class="status-running status-word">läuft</span> </span>')
    expect(html).not.toContain('class="last"')
  })

  it('zeigt bei einer Überschrift den vollen Titel und je Status Zahl und Wort in seiner Farbe', async () => {
    const node: TreeNode<Session> = {
      kind: 'ticket',
      key: 't:x.md',
      ticket: { path: entryPath('x.md'), number: '07', title: 'Baum zeigen' },
      featureTitle: 'Wald',
      activity: 'needs-you',
      hit: false,
      children: [sessionNode(), { ...sessionNode({ status: 'free' }), key: 's:b' }]
    }
    const html = squeeze(await renderHtml(SessionTreeTip, { node, top: 0, left: 8 }))
    expect(html).toContain('<strong>Wald › 07 Baum zeigen</strong>')
    expect(html).toContain(
      '<span class="status-needs-you status-word">1 braucht dich</span> · <span class="status-free status-word">1 frei</span>'
    )
  })

  it('nennt bei einer Session mit Kindern, was darunter geschieht', async () => {
    const node: TreeNode<Session> = {
      ...sessionNode({ status: 'running', waitingFor: undefined }),
      children: [{ ...sessionNode(), key: 's:kind' }]
    }
    const html = squeeze(await renderHtml(SessionTreeTip, { node, top: 0, left: 8 }))
    expect(html).toContain('darunter <span class="status-needs-you status-word">1 braucht dich</span>')
  })

  it('zeigt bei einer Shell Titel und Zustand als Wort', async () => {
    const node: TreeNode<Session> = {
      kind: 'shell',
      key: 'sh:1',
      shell: { id: '1', title: 'Terminal · src', ended: false },
      title: 'Terminal · src',
      hit: false,
      children: []
    }
    const html = squeeze(await renderHtml(SessionTreeTip, { node, top: 0, left: 8, shellWord: 'offen' }))
    expect(html).toContain('<strong>Terminal · src</strong> <span>offen</span>')
  })
})
