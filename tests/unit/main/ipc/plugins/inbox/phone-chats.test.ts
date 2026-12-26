// Unterhaltungen der Inbox für das Handy (remote-control/80), über einem echten Ordner.
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import type { Delivery } from '@src/shared/agent-inbox/delivery'
import type { InboxMove } from '@src/shared/inbox-view'
import { phoneBench } from './phone.testutil'

let bench: Awaited<ReturnType<typeof phoneBench>>
beforeEach(async () => void (bench = await phoneBench()))
afterEach(() => bench.dispose())

const act = (move: InboxMove, key: string = crypto.randomUUID()) => bench.chats.act({ root: bench.root, key, move })
async function list() {
  const read = await bench.chats.list({ root: bench.root })
  if ('reason' in read) throw new Error(read.reason)
  return read.value
}
async function open(id: string) {
  const read = await bench.chats.read({ root: bench.root, id })
  if ('reason' in read) throw new Error(read.reason)
  return read.value
}
const order = (threadId: string, part: Partial<Delivery>): Delivery =>
  ({ id: crypto.randomUUID(), threadId, recipient: 'reviewer', status: 'running', ...part }) as Delivery

describe('lesen', () => {
  it('nennt, wer etwas annimmt, und eine Frage an dich mit ihren Möglichkeiten', async () => {
    const question = { options: ['Ja', 'Nein'], reason: 'Es eilt.' }
    const { threadId } = await bench.writes('Soll ich?', { kind: 'decision_request', question })
    const { rows, contacts } = await list()
    expect(contacts.map(({ name }) => name)).toEqual(expect.arrayContaining(['Reviewer']))
    expect(contacts.map(({ name }) => name)).not.toContain('Ausgeschaltet')
    expect(rows).toMatchObject([{ id: threadId, agents: ['Reviewer'], excerpt: 'Soll ich?', asks: 'decision' }])
    const chat = await open(threadId)
    expect(chat.messages).toMatchObject([{ from: 'Reviewer', asks: { decision: true, ...question } }])
    expect(chat.contacts).toEqual([{ address: 'agent:reviewer', name: 'Reviewer' }])
  })

  it('kürzt lange Nachrichten und nennt, wie viele ältere fehlen; eine offene Frage bleibt', async () => {
    const { threadId } = await bench.writes('Noch offen?')
    for (let at = 0; at < 51; at++)
      await bench.writes('x'.repeat(at === 50 ? 20_001 : 1), { threadId, kind: 'status', expectsResponse: false })
    const { messages, earlier } = await open(threadId)
    expect([messages.length, earlier]).toEqual([51, 1])
    expect(messages[0]?.body).toBe('Noch offen?')
    expect(messages.at(-1)).toMatchObject({ cut: true })
  })

  it('kennt eine fremde Unterhaltung nicht', async () => {
    expect(await bench.chats.read({ root: bench.root, id: crypto.randomUUID() })).toEqual({ reason: 'missing' })
  })
})

describe('handeln', () => {
  it('beginnt mit derselben Kennung nur eine Unterhaltung', async () => {
    const key = crypto.randomUUID()
    const move = { kind: 'begin', to: 'agent:reviewer', body: 'Prüfe den Export' } as const
    const first = await act(move, key)
    expect(await act(move, key)).toEqual(first)
    expect((await list()).rows).toMatchObject([{ title: 'Prüfe den Export', agents: ['Reviewer'] }])
  })

  it('schreibt keinem abgeschalteten Agenten', async () => {
    expect(await act({ kind: 'begin', to: 'agent:aus', body: 'Hallo' })).toEqual({ reason: 'recipient' })
    expect((await list()).rows).toEqual([])
  })

  it('beantwortet die Entscheidung mit der gewählten Möglichkeit, nur einmal', async () => {
    const question = { options: ['Ja', 'Nein'] }
    const { threadId, messageId } = await bench.writes('Soll ich?', { kind: 'decision_request', question })
    const answer = { kind: 'answer', chat: threadId, message: messageId, option: 1, note: 'Später.' } as const
    expect(await act({ ...answer, option: undefined })).toEqual({ reason: 'changed' })
    expect(await act(answer)).toEqual({ value: { chat: threadId } })
    const { messages, glance } = await open(threadId)
    expect(glance.asks).toBeUndefined()
    expect(messages.at(-1)?.body).toMatch(/Nein[\s\S]*Später\./)
    expect(await act(answer)).toEqual({ reason: 'missing' })
  })

  it('schreibt weiter und archiviert; im Archiv nimmt sie nichts an', async () => {
    const { threadId: chat } = await bench.writes('Fertig.', { kind: 'status', expectsResponse: false })
    expect(await act({ kind: 'send', chat, to: 'agent:reviewer', body: 'Danke' })).toEqual({ value: { chat } })
    expect(await act({ kind: 'archive', chat, on: true })).toEqual({ value: { chat } })
    expect((await list()).rows).toMatchObject([{ archived: true }])
    expect(await act({ kind: 'send', chat, to: 'agent:reviewer', body: 'Noch was' })).toEqual({ reason: 'archived' })
    expect(await act({ kind: 'archive', chat, on: false })).toEqual({ value: { chat } })
  })

  it('steuert nur offene Aufträge dieser Unterhaltung und nur, wie ihr Zustand es zulässt', async () => {
    const { threadId: chat } = await bench.writes('Ich beginne.', { kind: 'status', expectsResponse: false })
    const running = order(chat, {})
    const foreign = order(crypto.randomUUID(), {})
    bench.deliveries.push(running, foreign, order(chat, { status: 'completed' }))
    const { orders, glance } = await open(chat)
    expect(orders).toEqual([{ id: running.id, agent: 'Reviewer', state: 'running', actions: ['stop'] }])
    expect(glance.running).toBe(true)
    const move = { kind: 'order', chat, action: 'stop' } as const
    expect(await act({ ...move, order: foreign.id })).toEqual({ reason: 'missing' })
    expect(await act({ ...move, order: running.id, action: 'retry' })).toEqual({ reason: 'changed' })
    expect(await act({ ...move, order: running.id })).toEqual({ value: { chat } })
    expect(bench.controlled).toEqual([{ id: running.id, action: 'stop' }])
  })
})
