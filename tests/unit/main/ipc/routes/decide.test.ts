import { workflowStores } from '@tests/fakes/workflow-profile'
import { fileReviews } from '@src/main/adapters/app-data/file-review'
import { createHash } from 'node:crypto'
import { acceptedReview } from '@src/main/git'
import { patchVersion } from '@src/shared/git/ticket-changes'
import { it, expect, vi } from 'vitest'
import { absolutePath, entryPath } from '@src/shared/brands'
import { workflow } from '@src/shared/contract/workflow'
import { memoryAppData } from '@tests/fakes/app-data'
import { fakePage } from '@tests/fakes/connection'
import { routeHarness } from '@tests/support/route-harness'
import { routeWorkflow, type WorkflowParts } from '@src/main/ipc/routes/workflow'
import { createWorkflowReader } from '@src/main/workflow/read'
import { memoryFiles } from '@tests/fakes/memory-files'
import type { WindowConnection as Page } from '@src/main/ports/connection'
import { fakeReviewThreads, message, uid } from '@tests/fakes/review-threads'

it('verweigert fremde Notizen und veraltete Fassungen, übergibt nur ausgewählte Entwürfe', async () => {
  const root = absolutePath('/test')
  const path = entryPath('.scratch/alpha/issues/02-test.md')
  const text = '---\nstage: verify\n---\n# 02: Test\n\n**Status:** ready-for-agent\n'
  const files = memoryFiles({ [path]: text })
  const { appData } = memoryAppData()
  const sender = fakePage(2)
  const parts = {
    reviewBusy: () => true,
    files,
    ...workflowStores(appData),
    registry: { environmentOf: () => ({ path: root, name: 'Test' }) },
    board: { state: { readWorkflow: createWorkflowReader() }, watch: { refreshWorkflow: vi.fn() } }
  } as unknown as WorkflowParts
  const route = routeHarness<Page>((router) => routeWorkflow(router, parts))
  const create = (text: string) =>
    route.call(
      workflow.changeReviewNotes,
      { path, change: { kind: 'create', note: { kind: 'draft', anchor: { kind: 'ticket' }, revision: 'rev', text } } },
      sender
    )
  await create('A')
  const state = await create('B')
  if ('reason' in state) throw Error(state.reason)
  const notes = state.notes.map(({ id, version }) => ({ id, version }))
  const call = (hash: string, selected: string[]) =>
    route.call(workflow.decide, { path, hash, notes, action: { kind: 'return', task: 'Beheben', selected } }, sender)
  const hash = files.hash.sha256OfText(text)
  const history = () => route.call(workflow.returnHistory, path, sender)
  const unknown = { path, id: crypto.randomUUID(), head: 'a'.repeat(40) }
  expect(await route.call(workflow.recheckFiles, unknown, sender)).toBeNull()
  expect(await route.call(workflow.decide, { path, hash, notes, action: { kind: 'accept' } }, sender)).toMatchObject({
    write: { kind: 'refused' }
  })
  expect(await call('alt', [notes[0]!.id])).toMatchObject({ write: { kind: 'changed' } })
  expect(await call(hash, [crypto.randomUUID()])).toMatchObject({ write: { kind: 'refused' } })
  expect(await history()).toEqual({ entries: [] })
  expect(await call(hash, [notes[0]!.id])).toMatchObject({
    write: { kind: 'saved', ticket: { stage: 'build', comments: expect.stringContaining('Gesamtes Ticket — A') } }
  })
  expect(await route.call(workflow.reviewNotes, path, sender)).toMatchObject({
    notes: [{ status: 'handedOff' }, { status: 'open', kind: 'draft' }]
  })
  expect(await history()).toMatchObject({
    entries: [
      {
        ticket: { path, hash, stage: 'verify' },
        original: null,
        code: null,
        action: { kind: 'return', task: 'Beheben', selected: [notes[0]!.id] },
        notes: [
          { text: 'A', kind: 'draft' },
          { text: 'B', kind: 'draft' }
        ],
        missing: expect.arrayContaining(['assignment', 'code', 'chat'])
      }
    ]
  })
  expect((await call(hash, [notes[0]!.id])).write.kind).not.toBe('saved')
  const prior = await history()
  if ('reason' in prior) throw Error(prior.reason)
  expect(prior.entries).toHaveLength(1)
  // Ein gesendeter Prüfchat: Verknüpfung des Tickets mit dem Chat und seine Nachrichten (erweiterungen/27).
  const chatMessages = [message(1)]
  const id = uid(2)
  const link = { threadId: notes[0]!.id, chatId: message(1).threadId }
  const threads = fakeReviewThreads({ root, id, links: [{ path, link }], messages: { [link.chatId]: chatMessages } })
  parts.reviewThreads = () => threads
  parts.returnSources = {
    sessions: async () => [],
    review: acceptedReview(fileReviews(appData)),
    trees: { viewsOf: () => [], details: vi.fn(), reviewDiff: vi.fn(), reviewText: vi.fn() }
  }
  const next = text + '\n- [x] Dialog\n  - Beleg: test · OK · 123abcd\n'
  await files.update(root, path, () => next)
  const current = await route.call(workflow.reviewNotes, path, sender)
  if ('reason' in current) throw Error(current.reason)
  const batch = {
    path,
    hash: files.hash.sha256OfText(next),
    notes: current.notes,
    action: {
      kind: 'return' as const,
      task: 'Neu',
      selected: [],
      handoff: {
        bugs: [],
        proofs: [],
        assets: [],
        chat: {
          environment: id,
          ticket: path,
          threadId: notes[0]!.id,
          eventKeys: current.journal.map((entry) => entry.key),
          messageIds: [uid(1)]
        }
      }
    }
  }
  const wrong = { ...batch.action.handoff.chat, threadId: uid(7) }
  expect(
    await route.call(
      workflow.decide,
      { ...batch, action: { ...batch.action, handoff: { ...batch.action.handoff, chat: wrong } } },
      sender
    )
  ).toMatchObject({ write: { kind: 'refused' } })
  const both = await Promise.all([
    route.call(workflow.decide, batch, sender),
    route.call(workflow.decide, batch, sender)
  ])
  expect(both.filter((item) => item.write.kind === 'saved')).toHaveLength(1)
  const linked = await files.readText(root, path)
  if ('reason' in linked) throw Error(linked.reason)
  expect(linked.text).toContain('(minimap-review:')
  expect(linked.text).not.toContain('Bitte nachsehen.')
  expect(linked.text).not.toContain('/test/')
  chatMessages.push(message(4))
  expect(await history()).toMatchObject({
    entries: [
      prior.entries[0],
      {
        ticket: { criteria: [{ evidence: [{ source: 'implementer', commit: '123abcd' }] }] },
        chat: { messages: [{ id: uid(1) }] }
      }
    ]
  })
})

it('veröffentlicht nach einem Schreibfehler keine Rückgabe und holt nur einen tatsächlich geschriebenen Stand nach', async () => {
  const root = absolutePath('/test')
  const path = entryPath('.scratch/alpha/issues/02-test.md')
  const text = '---\nstage: verify\n---\n# 02: Test\n\n**Status:** ready-for-agent\n'
  const { appData } = memoryAppData()
  const sender = fakePage(2)
  const files = memoryFiles({ [path]: text })
  const restart = () =>
    routeHarness<Page>((router) =>
      routeWorkflow(router, {
        files,
        ...workflowStores(appData),
        registry: { environmentOf: () => ({ path: root }) },
        board: { state: { readWorkflow: createWorkflowReader() }, watch: { refreshWorkflow: vi.fn() } }
      } as unknown as WorkflowParts)
    )
  const input = {
    path,
    hash: files.hash.sha256OfText(text),
    notes: [],
    action: { kind: 'return' as const, selected: [], task: 'Neu' }
  }
  const update = appData.update
  let count = 0
  appData.update = (file, change) => {
    if (++count === 1 || count === 3) return { ok: false, reason: 'io' }
    return update(file, change)
  }
  const route = restart()
  expect((await route.call(workflow.decide, input, sender)).write.kind).toBe('refused')
  expect(await route.call(workflow.returnHistory, path, sender)).toEqual({ entries: [] })
  expect(await files.readText(root, path)).toMatchObject({ text })
  expect(await route.call(workflow.decide, input, sender)).toMatchObject({ write: { kind: 'saved' }, handedOff: false })
  expect(await restart().call(workflow.returnHistory, path, sender)).toMatchObject({
    entries: [{ ticket: { hash: input.hash } }]
  })
})

it('bezieht den Ordner der Prüfnotizen ausschließlich vom aufrufenden Fenster', async () => {
  const east = fakePage(10)
  const west = fakePage(11)
  const parts = {
    ...workflowStores(),
    registry: {
      environmentOf: (page: Page) => ({ name: 'Projekt', path: absolutePath(page === east ? '/ost' : '/west') })
    }
  } as unknown as WorkflowParts
  const route = routeHarness<Page>((router) => routeWorkflow(router, parts))
  const path = '.scratch/board/issues/12-karte.md'
  const state = await route.call(
    workflow.changeReviewNotes,
    {
      path,
      change: { kind: 'create', note: { kind: 'note', anchor: { kind: 'ticket' }, text: 'Prüfen', revision: 'v1' } }
    },
    east
  )
  expect(state).toMatchObject({ notes: [{ text: 'Prüfen' }] })
  expect(await route.call(workflow.reviewNotes, path, east)).toEqual(state)
  expect(await route.call(workflow.reviewNotes, path, west)).toEqual({ notes: [], journal: [] })
})

function decisionWorld() {
  const root = absolutePath('/test')
  const path = entryPath('.scratch/alpha/issues/02-test.md')
  const text = '---\nstage: verify\n---\n# 02: Test\n\n**Status:** ready-for-agent\n\n- [x] Dialog\n'
  const files = memoryFiles({ [path]: text })
  const { appData } = memoryAppData()
  const sender = fakePage(2)
  const head = 'a'.repeat(40)
  const tree = {
    path: '/tree',
    owner: { kind: 'ticket', feature: 'alpha', number: '02' },
    base: 'main',
    since: 1,
    state: null
  }
  const dirty = [{ path: 'a.ts', from: null, change: 'modified', staging: 'unstaged' } as const]
  const current = { ok: true, head, files: [], fileCount: 0, uncommitted: dirty }
  const trees = {
    viewsOf: () => [tree],
    details: async () => current,
    reviewDiff: async () => ({ stamp: 'b'.repeat(64), binary: false, hunks: [] })
  }
  const parts = {
    files,
    ...workflowStores(appData),
    returnSources: { sessions: async () => [], trees, review: acceptedReview(fileReviews(appData)) },
    registry: { environmentOf: () => ({ path: root }) },
    board: { state: { readWorkflow: createWorkflowReader() }, watch: { refreshWorkflow: vi.fn() } }
  } as unknown as WorkflowParts
  const route = routeHarness<Page>((router) => routeWorkflow(router, parts))
  const input = { path, hash: files.hash.sha256OfText(text), notes: [], review: { worktree: tree.path, head } }
  return { route, sender, input, current }
}
it('verweigert Abnahme und Rückgabe bei anderem Patch gleicher Dateizahl oder neuem Commit', async () => {
  const { route, sender, input, current } = decisionWorld()
  const review = { ...input.review, fingerprint: 'c'.repeat(64) }
  for (const action of [{ kind: 'accept' } as const, { kind: 'return' as const, task: 'Neu', selected: [] }]) {
    expect(await route.call(workflow.decide, { ...input, review, action }, sender)).toMatchObject({
      revisionChanged: true,
      write: { kind: 'refused' }
    })
  }
  current.uncommitted = []
  current.head = 'b'.repeat(40)
  const action = { kind: 'accept' } as const
  expect((await route.call(workflow.decide, { ...input, action }, sender)).write.kind).not.toBe('saved')
  current.head = input.review.head
  expect((await route.call(workflow.decide, { ...input, action }, sender)).write.kind).toBe('saved')
})
it('hält manuelle Bestätigungen und lokale Belege auch außerhalb der Übergabe fest', async () => {
  const { route, sender, input, current } = decisionWorld()
  current.uncommitted = []
  const { path } = input
  const evidence = {
    path,
    pointId: 'criterion:0',
    revision: current.head + ':' + input.hash,
    anchorKey: 'Dialog',
    target: 'point' as const
  }
  const save = (text: string) =>
    route.call(workflow.changePointEvidence, { ...evidence, change: { kind: 'text', text } }, sender)
  await save('Lokal')
  const action = { kind: 'return' as const, task: 'Neu', selected: [] }
  const result = await route.call(workflow.decide, { ...input, action, confirmed: [0] }, sender)
  expect(result.write.kind).toBe('saved')
  if (result.write.kind === 'saved') expect(result.write.ticket.comments).not.toContain('Lokal')
  await save('Später')
  expect(await route.call(workflow.returnHistory, path, sender)).toMatchObject({
    entries: [{ confirmed: [0], evidence: [{ text: 'Lokal' }] }]
  })
})

it('bindet den offenen Stand an Worktree und Inhalt und sichert ihn in der Rückgabe', async () => {
  const { route, sender, input, current } = decisionWorld()
  const stamp = (path: string, letter: string) =>
    patchVersion(path, current, [letter.repeat(64)], (text) => createHash('sha256').update(text).digest('hex'))
  const { fingerprint } = await stamp('/tree', 'b')
  expect(fingerprint).not.toBe((await stamp('/other', 'b')).fingerprint)
  expect(fingerprint).not.toBe((await stamp('/tree', 'c')).fingerprint)
  const action = { kind: 'return' as const, task: 'Neu', selected: [] }
  const review = { ...input.review, fingerprint }
  expect((await route.call(workflow.decide, { ...input, review, action }, sender)).write.kind).toBe('saved')
  expect(await route.call(workflow.returnHistory, input.path, sender)).toMatchObject({ entries: [{ code: review }] })
})
