import { describe, expect, it, vi } from 'vitest'
import { messagesFor } from '@src/shared/i18n'
import type { SearchHit } from '@src/renderer/src/search/app-search'
import { chatSource, type ChatSearchData } from '@src/renderer/src/agent-inbox/search-chats'

const de = messagesFor('de')
const signal = new AbortController().signal
const thread = (id: string, title: string, lifecycle: 'open' | 'archived' = 'open') => ({
  id,
  title,
  lifecycle,
  participants: ['human:owner', 'agent:waechter']
})

function source(threads: ChatSearchData['threads']) {
  const open = vi.fn()
  return { open, chats: chatSource({ read: () => ({ messages: de, threads, profiles: [] }), open }) }
}

describe('Quelle „Chats“ (suche/03)', () => {
  it('findet Chats über den Titel in der Folge der Inbox, archivierte hinten, rechts die Agenten', () => {
    const { chats } = source([
      thread('alt', 'Worktree aufräumen', 'archived'),
      thread('neu', 'Worktree prüfen'),
      thread('anders', 'Board')
    ])
    const hits = chats.search('worktree', signal) as SearchHit[]
    expect(hits.map(({ id }) => id)).toEqual(['neu', 'alt'])
    expect(hits[0]).toMatchObject({ source: 'chats', icon: 'chat', context: 'waechter' })
    expect(hits[0]!.faded).toBeUndefined()
    expect(hits[1]).toMatchObject({ faded: true, status: { word: 'archiviert', tone: 'status-ended' } })
  })

  it('öffnet den Chat über seine ID, auch archiviert', () => {
    const { chats, open } = source([thread('alt', 'Alt', 'archived')])
    const [hit] = chats.search('', signal) as SearchHit[]
    chats.open(hit!, 'beside')
    expect(open).toHaveBeenCalledWith('alt')
  })
})
