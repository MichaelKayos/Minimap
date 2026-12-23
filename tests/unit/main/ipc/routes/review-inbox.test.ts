import { jsonReviews } from '@src/main/adapters/app-data/review-profile'
import { workflowStores } from '@tests/fakes/workflow-profile'
import { jsonInbox } from '@src/main/adapters/app-data/inbox-profile'
import { describe, expect, it, vi } from 'vitest'
import * as v from 'valibot'
import { absolutePath } from '@src/shared/brands'
import { inbox } from '@src/shared/contract/inbox'
import { workflow } from '@src/shared/contract/workflow'
import { messageSchema } from '@src/shared/agent-inbox/model'
import { reviewEvent } from '@src/shared/workflow/review-thread'
import { memoryAppData } from '@tests/fakes/app-data'
import { fakePage } from '@tests/fakes/connection'
import { message, snapshot, uid } from '@tests/fakes/inbox-snapshot'
import { ticket } from '@tests/unit/builders'
import { routeHarness } from '@tests/support/route-harness'
import { routeWorkflow, type WorkflowParts } from '@src/main/ipc/routes/workflow'
import { routeInbox } from '@src/main/ipc/routes/inbox'
import { inboxReviewThreads } from '@src/main/ipc/routes/inbox-review'
import { createInboxCoordinator, createInboxThreadWriter, type InboxReadModel } from '@src/main/agent-inbox'
import { createConnectionScopes } from '@src/main/page/connection-scope'
import { APP_FILES } from '@src/main/ports/app-data'
import { returnSources } from '@src/main/workflow/return-sources'
import type { ReviewParts } from '@src/main/workflow/review-parts'
import { memoryFiles } from '@tests/fakes/memory-files'
import type { WindowConnection as Page } from '@src/main/ports/connection'

const root = absolutePath('/main')
const first = fakePage(1)
const second = fakePage(2)
const path = '.scratch/demo/issues/03-dialog.md'
const note = { kind: 'note', anchor: { kind: 'ticket' }, text: 'Bitte prüfen', revision: 'v1' } as const
const create = { path, change: { kind: 'create', note } } as const
const unavailable = { reason: 'unavailable' } as const

function setup(data = memoryAppData(), current: InboxReadModel['current'] = () => undefined) {
  const files = memoryFiles({})
  const writer = createInboxThreadWriter(files)
  const elect = vi.fn(async () => unavailable)
  const coordinator = createInboxCoordinator({
    host: {
      canonical: async () => root,
      bind: async () => ({ value: uid(1) }),
      elect,
      journal: () => async () => unavailable,
      inspectJournal: async () => unavailable
    },
    files,
    writer,
    desktop: true,
    gitFiles: { kind: async () => undefined, readText: async () => undefined },
    listWorktrees: async () => ({ reason: 'missing' })
  })
  const registry = { environmentOf: ({ id }: { id: string }) => ({ path: absolutePath('/tree' + id), name: 'Demo' }) }
  const subscribe = vi.fn()
  const scopes = createConnectionScopes(vi.fn())
  const model = { subscribe, current } as unknown as InboxReadModel
  // Der Workflow liest die Gespräche über die Fähigkeit, die die Inbox anbietet (erweiterungen/27).
  const threads = inboxReviewThreads({ coordinator, model, data: jsonReviews(data.appData) })
  const route = routeHarness<Page>((router) => {
    routeWorkflow(router, {
      registry,
      ...workflowStores(data.appData),
      reviewThreads: () => threads
    } as unknown as WorkflowParts)
    routeInbox(
      router,
      model,
      registry,
      scopes.scopeOf,
      undefined,
      files,
      jsonInbox(data.appData),
      writer,
      undefined,
      undefined,
      coordinator,
      undefined,
      undefined,
      jsonReviews(data.appData)
    )
  })
  return { call: route.call, data, elect, subscribe, coordinator, threads, registry, files }
}

describe('lokaler Ticket-Chat', () => {
  it('behält eine ausdrücklich gesendete Frage bei unerreichbarem Agenten im Prüfchat', async () => {
    const { call, elect } = setup()
    const question = { path, recipient: 'agent:review', body: 'Was fehlt?', requestId: uid(42) }
    expect(await call(inbox.askReview, question, first)).toHaveProperty('reason')
    expect(elect).toHaveBeenCalledOnce()
    expect(await call(inbox.reviewThread, { path }, first)).toMatchObject({ thread: { pending: question } })
  })
  it('führt parallele Notizen zweier Worktrees auch offline ohne Agenten, Empfänger oder Wächter zusammen', async () => {
    const { call, data, elect, subscribe } = setup()
    const input = { path }
    expect(await call(inbox.reviewThread, input, first)).toEqual({ reason: 'missing' })
    const line = { kind: 'lines', path: 'x.ts', side: 'old', start: 1, end: 1, text: 'x' } as const
    await Promise.all([
      call(workflow.changeReviewNotes, create, first),
      call(
        workflow.changeReviewNotes,
        {
          path,
          change: { kind: 'create', note: { ...note, anchor: line } }
        },
        second
      )
    ])
    const result = await call(inbox.reviewThread, input, second)
    expect(result).toHaveProperty('thread')
    if ('reason' in result) return
    const { thread } = result
    expect(thread.events).toHaveLength(2)
    expect(thread.events.map((event) => event.note.anchor)).toContainEqual(line)
    expect(thread.reference).toEqual({ environment: uid(1), ticket: path, threadId: thread.events[0]!.note.id })
    for (const entry of thread.events) {
      expect(entry).not.toHaveProperty('to')
      expect(v.is(messageSchema, entry)).toBe(false)
      expect(v.is(reviewEvent, { ...entry, to: ['agent:owner'] })).toBe(false)
    }
    expect(await call(inbox.reviewThreads, undefined, first)).toEqual({ threads: [thread] })
    expect(await setup(data).call(inbox.reviewThread, { path, reference: thread.reference }, first)).toEqual(result)
    expect(elect).not.toHaveBeenCalled()
    expect(subscribe).not.toHaveBeenCalled()
  })

  it('hält Fassung und Herkunft über Bearbeitung, Korrektur und Entfernung hinweg ohne doppelte Einträge', async () => {
    const { call } = setup()
    const created = await call(workflow.changeReviewNotes, create, first)
    if ('reason' in created) throw Error(created.reason)
    const { id, version } = created.notes[0]!
    const edit = { path, change: { kind: 'edit', id, version, text: 'Korrektur' } } as const
    await call(workflow.changeReviewNotes, edit, first)
    expect(await call(workflow.changeReviewNotes, edit, second)).toEqual({ reason: 'changed' })
    await call(workflow.changeReviewNotes, { path, change: { kind: 'handoff', targets: [{ id, version: 2 }] } }, first)
    await call(workflow.changeReviewNotes, { path, change: { kind: 'correct', targets: [{ id, version: 3 }] } }, first)
    await call(workflow.changeReviewNotes, { path, change: { kind: 'remove', id, version: 4 } }, first)
    const result = await call(inbox.reviewThread, { path }, first)
    if ('reason' in result) throw Error(result.reason)
    expect(result.thread.events.map((entry) => entry.key)).toEqual([1, 2, 3, 4].map((n) => id + ':' + n))
    expect(result.thread.events[3]?.note).toMatchObject({ id, revision: 'v1', status: 'ready', text: 'Korrektur' })
    expect(await call(inbox.reviewThread, { path }, second)).toEqual(result)
    for (const delta of [{ ticket: 'other' }, { environment: uid(2) }, { threadId: uid(3) }])
      expect(
        await call(inbox.reviewThread, { path, reference: { ...result.thread.reference, ...delta } }, first)
      ).toEqual(unavailable)
  })

  it('behält Entwürfe privat und gibt bei fehlender Zuordnung keinen Chat aus', async () => {
    const { call, coordinator } = setup()
    await call(
      workflow.changeReviewNotes,
      { path, change: { kind: 'create', note: { ...note, kind: 'draft' } } },
      first
    )
    expect(await call(inbox.reviewThreads, undefined, first)).toEqual({ threads: [] })
    await call(workflow.changeReviewNotes, create, first)
    vi.spyOn(coordinator, 'reviewRoot').mockResolvedValue(unavailable)
    expect(await call(inbox.reviewThread, { path }, first)).toEqual(unavailable)
    expect(await call(inbox.reviewThreads, undefined, first)).toEqual(unavailable)
  })

  it('legt mit dem echten Anbieter die Nachrichten der Inbox in den Chat der Rückgabe', async () => {
    const chatId = uid(900)
    const { data, threads, registry, files } = setup(memoryAppData(), () => snapshot([message(1)]))
    data.appData.setKey(APP_FILES.reviewChatLinks, JSON.stringify([uid(1), path]), { threadId: uid(3), chatId })
    const parts = {
      registry,
      files,
      ...workflowStores(data.appData),
      reviewThreads: () => threads,
      board: { state: {} }
    } as unknown as ReviewParts
    const result = await returnSources(parts, first, root, root).sources(ticket({ path }), undefined)
    expect(result.chat).toMatchObject({ chatId, messages: [{ id: uid(1), body: 'Bitte nachsehen.' }] })
    expect(result.missing).not.toContain('chat')
  })
})
