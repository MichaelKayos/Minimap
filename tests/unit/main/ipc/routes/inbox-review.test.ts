/**
 * Die Inbox bietet `review-threads` an (erweiterungen/27, Kriterium 5, `inboxReviewThreads`): Wurzel über den Koordinator, ohne ihn
 * `none`; Verknüpfungen aus `reviewLinks` ohne ihr eigenes Feld `last`; Nachrichten eines Chats unverändert aus dem
 * Lesemodell. Dazu der Typtest: Ihre Nachrichten und Verknüpfungen passen auf das Modell des Workflows.
 */
import { jsonReviews } from '@src/main/adapters/app-data/review-profile'
import { describe, expect, expectTypeOf, it } from 'vitest'
import { absolutePath } from '@src/shared/brands'
import type { InboxMessage } from '@src/shared/agent-inbox/model'
import type { ReviewLink, ReviewMessage } from '@src/shared/workflow/review-thread'
import { reviewLinks } from '@src/main/agent-inbox'
import { inboxReviewThreads } from '@src/main/ipc/routes/inbox-review'
import { createSerially } from '@src/main/workflow/board'
import { memoryAppData } from '@tests/fakes/app-data'
import { message, snapshot, uid } from '@tests/fakes/inbox-snapshot'

const root = absolutePath('/test')
const path = '.scratch/a/issues/01-test.md'
const bound = { value: { root, id: uid(1), context: root, checkout: null } }

describe('review-threads der Inbox (Haupt)', () => {
  it('root: mit Koordinator Wurzel und Kennung, ohne ihn none, scheitert die Zuordnung unresolved', async () => {
    const model = { current: () => undefined }
    const context = root
    expect(
      await inboxReviewThreads({ model, coordinator: { reviewRoot: async () => bound } }).root({ context })
    ).toEqual({ value: { root, id: uid(1) } })
    expect(await inboxReviewThreads({ model }).root({ context })).toEqual({ reason: 'none' })
    const conflict = { reviewRoot: async () => ({ reason: 'conflict' as const }) }
    expect(await inboxReviewThreads({ model, coordinator: conflict }).root({ context })).toEqual({
      reason: 'unresolved'
    })
    const thrown = { reviewRoot: async () => Promise.reject(Error('weg')) }
    expect(await inboxReviewThreads({ model, coordinator: thrown }).root({ context })).toEqual({
      reason: 'unresolved'
    })
  })

  it('links: die Verknüpfungen der Umgebung ohne `last`; ohne Daten unavailable', async () => {
    const { appData } = memoryAppData()
    const question = { path, recipient: 'agent:tester', body: 'Frage', requestId: uid(4) }
    await reviewLinks(jsonReviews(appData), uid(1), createSerially()).send(question, uid(2), async () => ({
      ok: true,
      id: uid(9)
    }))
    const threads = inboxReviewThreads({ model: { current: () => undefined }, data: jsonReviews(appData) })
    expect(await threads.links({ id: uid(1) })).toEqual({
      value: [{ path, link: { threadId: uid(2), chatId: uid(9) } }]
    })
    expect(await threads.links({ id: uid(3) })).toEqual({ value: [] })
    expect(await inboxReviewThreads({ model: { current: () => undefined } }).links({ id: uid(1) })).toEqual({
      reason: 'unavailable'
    })
  })

  it('messages: die Nachrichten eines Chats unverändert, null wenn er fehlt', async () => {
    const state = snapshot([message(1), message(2)])
    const threads = inboxReviewThreads({ model: { current: () => state } })
    const read = await threads.messages({ root, chatId: message(1).threadId })
    expect(read).toEqual({ value: state.threads[0]!.messages })
    expect(await threads.messages({ root, chatId: uid(5) })).toEqual({ value: null })
  })

  it('Typen: eine Nachricht der Inbox ist eine des Workflows, ihre Verknüpfung erweitert die des Workflows', () => {
    expectTypeOf<InboxMessage>().toExtend<ReviewMessage>()
    type StoredLink = NonNullable<ReturnType<ReturnType<typeof reviewLinks>['read']>>
    expectTypeOf<StoredLink>().toExtend<ReviewLink>()
  })
})
