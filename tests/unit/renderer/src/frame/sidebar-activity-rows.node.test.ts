import { describe, expect, it } from 'vitest'
import {
  inboxGroups,
  sideListTarget,
  workflowRows,
  type InboxListSource
} from '@src/renderer/src/frame/sidebar-activity-rows'
import type { InboxAttentionItem } from '@src/shared/agent-inbox/questions'
import type { InboxMessage } from '@src/shared/agent-inbox/model'
import type { InboxRow, InboxThread } from '@src/renderer/src/agent-inbox/threads'

const message = (id: string, threadId: string, from: string, createdAt: string): InboxMessage => ({
  id,
  threadId,
  from,
  to: ['human:owner'],
  kind: 'question',
  createdAt,
  correlationId: id,
  replyTo: null,
  expectsResponse: true,
  references: [],
  body: 'Frage',
  fingerprint: id,
  isNew: false
})

function row(id: string, title: string, messages: InboxMessage[], lifecycle: 'open' | 'archived' = 'open'): InboxRow {
  const thread: InboxThread = {
    id,
    title,
    createdAt: '2026-12-01T08:00:00Z',
    createdBy: 'human:owner',
    participants: ['human:owner'],
    lifecycle,
    mode: 'addressed',
    references: [],
    body: '',
    messages
  }
  return { thread, latest: messages.at(-1), unread: 0, questions: 0, invalid: false }
}

const item = (id: string, threadId: string, messageId: string, title: string): InboxAttentionItem => ({
  id,
  threadId,
  messageId,
  kind: 'question',
  title
})

const words = {
  needs: 'Braucht dich',
  others: 'Weitere Unterhaltungen',
  sender: (participant: string) => (participant === 'human:owner' ? 'Du' : participant.slice(6)),
  time: (timestamp: string) => timestamp.slice(11, 16)
}

const rows = [
  row('t1', 'Review', [message('m1', 't1', 'agent:qa', '2026-12-14T10:24:00Z')]),
  row('t2', 'Plan', [message('m2', 't2', 'agent:planer', '2026-12-14T09:00:00Z')]),
  row('t3', 'Alt', [message('m3', 't3', 'agent:qa', '2026-12-13T09:00:00Z')], 'archived'),
  row('t4', 'Leer', [])
]
const attention = [item('q1', 't1', 'm1', 'Review')]
const source = (open?: InboxListSource['open'], items = attention): InboxListSource => ({
  attention: items,
  rows,
  open
})

describe('Liste der Inbox in der Seitenleiste (app-rahmen/71)', () => {
  it('zuerst „Braucht dich“ als Wort mit Amber, dann die übrigen; je Zeile Absender, Betreff und Zeit', () => {
    const groups = inboxGroups(source(), words)
    expect(groups.map(({ heading, tone }) => [heading, tone])).toEqual([
      ['Braucht dich', 'needs-you'],
      ['Weitere Unterhaltungen', undefined]
    ])
    expect(groups[0]!.rows).toEqual([{ key: 'action:q1', title: 'qa: Review', meta: '10:24', current: false }])
    // Archivierte fehlen; ohne Nachricht zählt die Unterhaltung selbst.
    expect(groups[1]!.rows.map(({ key, title, meta }) => [key, title, meta])).toEqual([
      ['thread:t2', 'planer: Plan', '09:00'],
      ['thread:t4', 'Du: Leer', '08:00']
    ])
  })

  it('beantwortet rückt der Eintrag aus „Braucht dich“ unter die übrigen', () => {
    const groups = inboxGroups(source(undefined, []), words)
    expect(groups.map(({ key }) => key)).toEqual(['others'])
    expect(groups[0]!.rows.map(({ key }) => key)).toEqual(['thread:t1', 'thread:t2', 'thread:t4'])
  })

  it('markiert den offenen Eintrag nur, solange die Seite Inbox steht', () => {
    expect(inboxGroups(source({ selected: 't1', action: 'q1' }), words)[0]!.rows[0]!.current).toBe(true)
    const thread = inboxGroups(source({ selected: 't2', action: null }), words)[1]!.rows
    expect(thread.map(({ current }) => current)).toEqual([true, false])
    const closed = inboxGroups(source(undefined), words).flatMap((group) => group.rows)
    expect(closed.some(({ current }) => current)).toBe(false)
    // Nach der Antwort steht die Auswahl noch auf dem beantworteten Eintrag: Die Unterhaltung ist offen.
    const answered = inboxGroups(source({ selected: 't1', action: 'q1' }, []), words)[0]!.rows
    expect(answered[0]).toMatchObject({ key: 'thread:t1', current: true })
  })

  it('ohne Einträge keine Abschnitte', () => {
    expect(inboxGroups({ attention: [], rows: [], open: undefined }, words)).toEqual([])
  })
})

const workflows = [
  { file: 'a.json', id: 'wa', name: 'Release', archived: false },
  { file: 'b.json', id: 'wb', name: 'Review', archived: false },
  { file: 'c.json', id: 'wc', name: 'Alt', archived: true },
  { file: 'd.json', id: 'wd', name: 'Archiv mit Lauf', archived: true }
]
const run = (runId: string, id: string, status: string) => ({
  runId,
  definition: { id, name: `Lauf ${runId}` },
  checkpoints: [{ state: { status } }]
})
const states: Record<string, string> = { running: 'Läuft', waiting: 'Wartet' }
const stateWords = { state: (status: string | undefined) => states[status ?? ''] ?? '?' }

describe('Liste der Workflows in der Seitenleiste (app-rahmen/71)', () => {
  it('je Workflow eine Zeile mit Symbol, darunter eingerückt seine laufenden Läufe mit Wort', () => {
    const list = workflowRows(
      workflows,
      [run('r1', 'wa', 'running'), run('r2', 'wa', 'waiting'), run('r3', 'wd', 'running'), run('r4', 'weg', 'running')],
      undefined,
      stateWords
    )
    expect(list.map(({ key, depth, meta, tone }) => [key, depth, meta, tone])).toEqual([
      ['workflow:a.json', undefined, undefined, undefined],
      ['run:r1', 2, 'Läuft', 'running'],
      ['run:r2', 2, 'Wartet', undefined],
      ['workflow:b.json', undefined, undefined, undefined],
      // Archiviert fehlt, außer ein Lauf läuft noch; ein Lauf ohne Workflow steht am Ende.
      ['workflow:d.json', undefined, undefined, undefined],
      ['run:r3', 2, 'Läuft', 'running'],
      ['run:r4', 0, 'Läuft', 'running']
    ])
    expect(list[0]).toMatchObject({ icon: 'workflow', title: 'Release' })
    expect(list[1]!.title).toBe('Lauf r1')
  })

  it('markiert den offenen Lauf oder den gewählten Workflow', () => {
    const runs = [run('r1', 'wa', 'running')]
    const byRun = workflowRows(workflows, runs, { run: 'r1' }, stateWords)
    expect(byRun.filter(({ current }) => current).map(({ key }) => key)).toEqual(['run:r1'])
    const byWorkflow = workflowRows(workflows, runs, { definition: 'b.json' }, stateWords)
    expect(byWorkflow.filter(({ current }) => current).map(({ key }) => key)).toEqual(['workflow:b.json'])
    expect(workflowRows(workflows, runs, {}, stateWords).some(({ current }) => current)).toBe(false)
  })

  it('ohne Workflows und Läufe keine Zeile', () => {
    expect(workflowRows([], [], undefined, stateWords)).toEqual([])
  })
})

describe('Schlüssel der Zeilen (app-rahmen/71)', () => {
  it('führt zurück zu dem, was die Zeile öffnet', () => {
    expect(sideListTarget('action:question:m1:human:owner')).toEqual({ kind: 'action', id: 'question:m1:human:owner' })
    expect(sideListTarget('thread:t1')).toEqual({ kind: 'thread', id: 't1' })
    expect(sideListTarget('workflow:dir/a.json')).toEqual({ kind: 'workflow', file: 'dir/a.json' })
    expect(sideListTarget('run:r1')).toEqual({ kind: 'run', id: 'r1' })
    expect(sideListTarget('pane:1')).toBeUndefined()
  })
})
