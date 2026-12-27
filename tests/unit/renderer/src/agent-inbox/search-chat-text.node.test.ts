import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { INBOX_SEARCH_LIMIT, type InboxHit } from '@src/shared/agent-inbox/inbox-search'
import { messagesFor } from '@src/shared/i18n'
import { TEXT_SEARCH_LIMITS } from '@src/shared/text-search'
import type { SearchHit, SearchProgress } from '@src/renderer/src/search/app-search'
import { chatTextSource, type ChatTextData, type ChatTextThread } from '@src/renderer/src/agent-inbox/search-chat-text'
import { TEXT_DELAY_MS } from '@src/renderer/src/search/sources/text'

const de = messagesFor('de')

const message = (id: string, from: string, body = '') => ({ id, from, body })

const thread = (id: string, fields: Partial<ChatTextThread> = {}): ChatTextThread => ({
  id,
  title: `Chat ${id}`,
  participants: ['human:owner', 'agent:waechter'],
  lifecycle: 'open',
  messages: [],
  ...fields
})

const hitOf = (threadId: string, messageId: string | undefined, excerpt: string): InboxHit => ({
  threadId,
  ...(messageId && { messageId }),
  excerpt
})

function source(
  threads: readonly ChatTextThread[],
  find: (query: string) => Promise<readonly InboxHit[]> = async () => [],
  fields: Partial<ChatTextData> = {}
) {
  const open = vi.fn()
  const ask = vi.fn(find)
  const data: ChatTextData = {
    messages: de,
    threads,
    profiles: [{ id: 'waechter', name: 'Wächter', description: '', provider: 'claude-code' } as never],
    ...fields
  }
  return { open, ask, chats: chatTextSource({ find: ask, read: () => data, open }) }
}

/** Sucht und lässt die Pause verstreichen. */
async function searched(
  chats: ReturnType<typeof source>['chats'],
  query: string,
  signal = new AbortController().signal,
  progress?: SearchProgress
): Promise<SearchHit[]> {
  const found = chats.search(query, signal, progress) as Promise<SearchHit[]>
  await vi.runAllTimersAsync()
  return found
}

const text = (hit: SearchHit) => hit.parts.map(({ text: piece }) => piece).join('')
const marked = (hit: SearchHit) => hit.parts.filter(({ match }) => match).map(({ text: piece }) => piece)

beforeEach(() => vi.useFakeTimers())
afterEach(() => vi.useRealTimers())

describe('Chats im Reiter „Text“ über den Index der Inbox (suche/08, suche/10)', () => {
  it('fragt unter zwei Zeichen nicht und erst nach einer kurzen Pause', async () => {
    const { chats, ask } = source([thread('a', { messages: [message('m1', 'agent:waechter')] })], async () => [
      hitOf('a', 'm1', 'Polarlicht')
    ])
    expect(await chats.search('p', new AbortController().signal)).toEqual([])
    const found = chats.search('po', new AbortController().signal) as Promise<SearchHit[]>
    await vi.advanceTimersByTimeAsync(TEXT_DELAY_MS - 1)
    expect(ask).not.toHaveBeenCalled()
    await vi.advanceTimersByTimeAsync(1)
    expect(ask).toHaveBeenCalledExactlyOnceWith('po')
    expect(await found).toHaveLength(1)
  })

  it('zeigt den Treffer des Index: Absender und Ausschnitt, die Begriffe markiert, Operatoren nicht', async () => {
    const { chats, ask } = source(
      [thread('a', { title: 'Wetter', messages: [message('m1', 'human:owner'), message('m2', 'agent:waechter')] })],
      async () => [hitOf('a', 'm2', 'Heute gibt es **POLARLICHT** und Nordlicht und Polarlicht')]
    )
    const [hit, ...rest] = await searched(chats, 'from:wächter polarlicht nord')
    expect(ask).toHaveBeenCalledExactlyOnceWith('from:wächter polarlicht nord')
    expect(rest).toEqual([])
    expect(hit).toMatchObject({
      source: 'chat-text',
      icon: 'chat',
      line: 2,
      place: { kind: 'chat', threadId: 'a', messageId: 'm2' },
      group: { key: 'chat:a', parts: [{ text: 'Wetter', match: false }], icon: 'chat', context: 'Wächter' }
    })
    // Wie in der Liste der Inbox ohne Markdown; der Name des Absenders passt nicht zu einem freien Begriff.
    expect(text(hit!)).toBe('Wächter: Heute gibt es POLARLICHT und Nordlicht und Polarlicht')
    expect(marked(hit!)).toEqual(['POLARLICHT', 'Nord', 'Polarlicht'])
    expect(hit!.beside).toBeFalsy()
  })

  it('steht ein Begriff im Text der Nachricht, zeigt sie dessen Zeile wie bisher; nur mit Operatoren die erste', async () => {
    const body = 'Erste Zeile\n\nHeute gibt es Polarlicht über dem Nordmeer'
    const { chats } = source([thread('a', { messages: [message('m1', 'agent:waechter', body)] })], async () => [
      hitOf('a', 'm1', 'Erste Zeile Heute gibt es Polarlicht über dem Nordmeer Chat a agent:waechter wächter')
    ])
    const [hit] = await searched(chats, 'polarlicht')
    expect(text(hit!)).toBe('Wächter: Heute gibt es Polarlicht über dem Nordmeer')
    expect(marked(hit!)).toEqual(['Polarlicht'])
    const [operator] = await searched(chats, 'from:waechter')
    expect(text(operator!)).toBe('Wächter: Erste Zeile')
    expect(marked(operator!)).toEqual([])
  })

  it('kürzt lange Zeilen hinter der Fundstelle', async () => {
    const long = `${'x'.repeat(50)} Polarlicht ${'y'.repeat(1_000)}`
    const { chats } = source([thread('a', { messages: [message('m1', 'human:owner', long)] })], async () => [
      hitOf('a', 'm1', long.slice(0, 200))
    ])
    const [hit] = await searched(chats, 'polar')
    expect(text(hit!).length).toBeLessThan(TEXT_SEARCH_LIMITS.lineLength + 20)
    expect(text(hit!).startsWith('Du: …')).toBe(true)
  })

  it('markiert auch den Absender, wenn ein Begriff zu ihm passt', async () => {
    const { chats } = source([thread('a', { messages: [message('m1', 'agent:waechter')] })], async () => [
      hitOf('a', 'm1', 'Bericht fertig agent:waechter wächter')
    ])
    const [hit] = await searched(chats, 'wächter')
    expect(marked(hit!)).toEqual(['Wächter', 'wächter'])
  })

  it('gruppiert je Chat in der Folge des Index, archivierte hinten, gekennzeichnet und zurückgenommen', async () => {
    const { chats } = source(
      [
        thread('alt', { title: 'Alt', lifecycle: 'archived', messages: [message('a1', 'human:owner')] }),
        thread('neu', { title: 'Neu', messages: [message('n1', 'human:owner'), message('n2', 'human:owner')] }),
        thread('mitte', { title: 'Mitte', messages: [message('x1', 'human:owner')] })
      ],
      async () => [
        hitOf('alt', 'a1', 'Polarlicht'),
        hitOf('neu', 'n2', 'Polarlicht zwei'),
        hitOf('mitte', 'x1', 'Polarlicht'),
        hitOf('neu', 'n1', 'Polarlicht eins'),
        hitOf('weg', 'w1', 'Polarlicht')
      ]
    )
    const hits = await searched(chats, 'polar')
    expect(hits.map(({ place }) => place)).toEqual([
      { kind: 'chat', threadId: 'neu', messageId: 'n1' },
      { kind: 'chat', threadId: 'neu', messageId: 'n2' },
      { kind: 'chat', threadId: 'mitte', messageId: 'x1' },
      { kind: 'chat', threadId: 'alt', messageId: 'a1' }
    ])
    expect(hits.at(-1)!.group).toEqual({
      key: 'chat:alt',
      parts: [{ text: 'Alt', match: false }],
      icon: 'chat',
      context: 'Wächter · archiviert'
    })
    expect(hits.map(({ faded }) => !!faded)).toEqual([false, false, false, true])
  })

  it('ein Treffer ohne Nachricht nennt den Chat ohne Absender und öffnet ihn ohne Nachricht', async () => {
    const { chats, open } = source([thread('leer', { title: 'Leer' })], async () => [
      hitOf('leer', undefined, 'Leer Polarlicht')
    ])
    const [hit] = await searched(chats, 'polar')
    expect(hit!.line).toBeUndefined()
    expect(text(hit!)).toBe('Leer Polarlicht')
    chats.open(hit!, 'here')
    expect(open).toHaveBeenCalledExactlyOnceWith('leer', undefined)
  })

  it('meldet „mehr“, wenn der Index an seiner Grenze aufhörte', async () => {
    const many = Array.from({ length: INBOX_SEARCH_LIMIT }, (_, index) => hitOf('a', `m${index}`, 'Polarlicht'))
    const truncated = vi.fn()
    const progress = { partial: vi.fn(), failed: vi.fn(), truncated }
    const { chats } = source(
      [thread('a', { messages: many.map(({ messageId }) => message(messageId!, 'human:owner')) })],
      async () => many
    )
    expect(await searched(chats, 'polar', undefined, progress)).toHaveLength(INBOX_SEARCH_LIMIT)
    expect(truncated).toHaveBeenCalledOnce()
    const few = source([thread('a', { messages: [message('m0', 'human:owner')] })], async () => many.slice(0, 1))
    await searched(few.chats, 'polar', undefined, progress)
    expect(truncated).toHaveBeenCalledOnce()
    expect(progress.failed).not.toHaveBeenCalled()
  })

  it('kürzt die Eingabe auf die Länge der Textsuche', async () => {
    const { chats, ask } = source([])
    await searched(chats, 'x'.repeat(TEXT_SEARCH_LIMITS.queryLength + 50))
    expect(ask).toHaveBeenCalledExactlyOnceWith('x'.repeat(TEXT_SEARCH_LIMITS.queryLength))
  })

  it('bricht ab: vor der Abfrage fragt sie nicht, danach verwirft sie die Antwort', async () => {
    const { chats, ask } = source([thread('a', { messages: [message('m1', 'human:owner')] })], async () => [
      hitOf('a', 'm1', 'Polarlicht')
    ])
    const before = new AbortController()
    const early = chats.search('polar', before.signal) as Promise<SearchHit[]>
    before.abort()
    expect(await early).toEqual([])
    expect(ask).not.toHaveBeenCalled()

    const after = new AbortController()
    let answer!: (hits: InboxHit[]) => void
    ask.mockImplementationOnce(() => new Promise((resolve) => (answer = resolve)))
    const late = chats.search('polar', after.signal) as Promise<SearchHit[]>
    await vi.runAllTimersAsync()
    after.abort()
    answer([hitOf('a', 'm1', 'Polarlicht')])
    expect(await late).toEqual([])
  })

  it('scheitert die Abfrage, findet sie nichts und meldet keinen Fehler der Textsuche', async () => {
    const { chats } = source([thread('a')], () => Promise.reject(new Error('weg')))
    const progress = { partial: vi.fn(), failed: vi.fn(), truncated: vi.fn() }
    expect(await searched(chats, 'polar', undefined, progress)).toEqual([])
    expect(progress.failed).not.toHaveBeenCalled()
    expect(progress.truncated).not.toHaveBeenCalled()
  })

  it('Enter öffnet den Chat an der Nachricht', async () => {
    const { chats, open } = source(
      [thread('a', { lifecycle: 'archived', messages: [message('m1', 'human:owner')] })],
      async () => [hitOf('a', 'm1', 'Polarlicht')]
    )
    const [hit] = await searched(chats, 'polar')
    chats.open(hit!, 'beside')
    expect(open).toHaveBeenCalledExactlyOnceWith('a', 'm1')
    chats.open({ ...hit!, place: undefined }, 'here')
    chats.open({ ...hit!, place: { kind: 'file', path: 'a.md', line: 1, column: 1 } }, 'here')
    expect(open).toHaveBeenCalledOnce()
  })
})
