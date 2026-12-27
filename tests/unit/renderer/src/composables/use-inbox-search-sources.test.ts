import { createPinia, setActivePinia } from 'pinia'
import { effectScope } from 'vue'
import { flushPromises } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'
import { contract } from '@src/shared/contract'
import { useInboxSearchSources } from '@src/renderer/src/composables/use-inbox-search-sources'
import type { SearchHit } from '@src/renderer/src/search/app-search'
import { useInboxStore } from '@src/renderer/src/stores/inbox'
import type { InboxSnapshot } from '@src/shared/agent-inbox/model'
import { message, snapshot } from '@tests/fakes/inbox-snapshot'
import { fakeApi } from '../../../api-module'

/** Die Inbox folgt; ihr erster Stand kommt erst mit `answer`. */
function inboxLoading() {
  setActivePinia(createPinia())
  let answer!: (value: InboxSnapshot) => void
  const api = fakeApi()
  api.inbox.list.mockReturnValueOnce(new Promise<InboxSnapshot>((resolve) => (answer = resolve)))
  // Der Index der Inbox im Hauptprozess (suche/10): ein Treffer je Nachricht des Stands.
  api.answer(contract.inbox.search, () =>
    useInboxStore().snapshot.threads.flatMap(({ id, messages }) =>
      messages.map((entry) => ({ threadId: id, messageId: entry.id, excerpt: entry.body }))
    )
  )
  const scope = effectScope()
  scope.run(() => useInboxStore().follow())
  const sources = useInboxSearchSources()
  const search = (id: string, query: string) =>
    sources.find((source) => source.id === id)!.search(query, new AbortController().signal)
  return { answer, scope, search }
}

const names = (hits: readonly SearchHit[]) => hits.map(({ id }) => id)

describe('useInboxSearchSources: Chats (suche/03, suche/08)', () => {
  it('eine Suche vor dem ersten Stand der Inbox wartet auf ihn und findet den Chat', async () => {
    const { answer, scope, search } = inboxLoading()
    const chats = search('chats', 'Rückfrage')
    const text = search('chat-text', 'Nachricht')
    expect(chats).toBeInstanceOf(Promise)
    const data = snapshot([message(1, { body: 'Nachricht eins' })])
    answer(data)
    await flushPromises()
    expect(names(await chats)).toEqual([data.threads[0]!.id])
    expect((await text).length).toBeGreaterThan(0)
    // Mit dem Stand antwortet die Quelle wieder sofort.
    expect(names(search('chats', 'Rückfrage') as SearchHit[])).toEqual([data.threads[0]!.id])
    scope.stop()
  })

  it('fällt die Inbox aus oder endet ihr Folgen, wartet die Suche nicht weiter', async () => {
    const first = inboxLoading()
    const pending = first.search('chats', 'Rückfrage')
    first.scope.stop()
    expect(await pending).toEqual([])

    setActivePinia(createPinia())
    fakeApi().inbox.list.mockRejectedValueOnce(new Error('weg'))
    const scope = effectScope()
    scope.run(() => useInboxStore().follow())
    const failed = useInboxSearchSources()
      .find(({ id }) => id === 'chats')!
      .search('Rückfrage', new AbortController().signal)
    await flushPromises()
    expect(await failed).toEqual([])
    scope.stop()
  })
})
