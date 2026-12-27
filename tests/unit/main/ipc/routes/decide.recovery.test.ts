import { workflowStores } from '@tests/fakes/workflow-profile'
import { it, expect, vi } from 'vitest'
import { acceptedReview } from '@src/main/git'
import { absolutePath, entryPath } from '@src/shared/brands'
import { workflow } from '@src/shared/contract/workflow'
import { APP_FILES } from '@src/main/ports/app-data'
import { routeWorkflow, type WorkflowParts } from '@src/main/ipc/routes/workflow'
import { createWorkflowReader } from '@src/main/workflow/read'
import type { WindowConnection as Page } from '@src/main/ports/connection'
import { memoryAppData } from '@tests/fakes/app-data'
import { memoryFiles } from '@tests/fakes/memory-files'
import { fakePage } from '@tests/fakes/connection'
import { routeHarness } from '@tests/support/route-harness'
import { fakeReviewThreads, uid } from '@tests/fakes/review-threads'

const root = absolutePath('/test')
const path = entryPath('.scratch/alpha/issues/02-test.md')
const text = '---\nstage: verify\n---\n# 02: Test\n\n**Status:** ready-for-agent\n'

/** Eine Rückgabe, deren Abschluss nach dem Schreiben des Tickets scheitert (Absturz, Schreibfehler). */
async function interrupted() {
  const files = memoryFiles({ [path]: text })
  const memory = memoryAppData()
  const { appData } = memory
  let failFinish = true
  const update = appData.update
  appData.update = vi.fn((file, change) => {
    const pending = Object.values((memory.files.get(file) as Record<string, unknown>) ?? {}).some(
      (value) => !!value && typeof value === 'object' && 'pending' in value
    )
    if (failFinish && file === APP_FILES.reviewNotes && pending) return { ok: false, reason: 'io' } as const
    return update(file, change)
  })
  const sender = fakePage(2)
  const parts = {
    files,
    ...workflowStores(appData),
    registry: { environmentOf: () => ({ path: root, name: 'Test' }) },
    board: { state: { readWorkflow: createWorkflowReader() }, watch: { refreshWorkflow: vi.fn() } }
  } as unknown as WorkflowParts
  const route = routeHarness<Page>((router) => routeWorkflow(router, parts))
  const notesNow = async () => {
    const state = await route.call(workflow.reviewNotes, path, sender)
    if ('reason' in state) throw Error(state.reason)
    return state.notes
  }
  await route.call(
    workflow.changeReviewNotes,
    {
      path,
      change: { kind: 'create', note: { kind: 'note', anchor: { kind: 'ticket' }, revision: 'rev', text: 'A' } }
    },
    sender
  )
  const notes = await notesNow()
  const decide = async (task: string, selected = [notes[0]!.id]) => {
    const current = await files.readText(root, path)
    if ('reason' in current) throw Error(current.reason)
    return route.call(
      workflow.decide,
      {
        path,
        hash: files.hash.sha256OfText(current.text),
        notes: (await notesNow()).filter((note) => note.status !== 'done'),
        action: { kind: 'return', task, selected }
      },
      sender
    )
  }
  const result = await decide('Beheben')
  failFinish = false
  const history = () => route.call(workflow.returnHistory, path, sender)
  return { result, decide, history, files, notesNow, route: { ...route, parts }, sender, notes }
}

it('erkennt die geschriebene Rückgabe am Kommentar, auch wenn das Ticket danach geändert wurde', async () => {
  const { result, history, files, notesNow } = await interrupted()
  expect(result).toMatchObject({ write: { kind: 'saved' }, handedOff: false })
  // Die Nacharbeit verschiebt das Ticket und ergänzt einen Kommentar, bevor der Verlauf gelesen wird.
  await files.update(root, path, (current) => current.replace('stage: build', 'stage: verify') + '- Korrektur: x\n')
  expect(await history()).toMatchObject({ entries: [{ action: { task: 'Beheben' } }] })
  expect(await notesNow()).toMatchObject([{ status: 'handedOff' }])
})

it('nimmt die Rückgabe in den Verlauf, auch wenn die Notizen inzwischen eine andere Fassung haben', async () => {
  const { history, notesNow, route, sender, notes } = await interrupted()
  await route.call(
    workflow.changeReviewNotes,
    { path, change: { kind: 'edit', id: notes[0]!.id, version: notes[0]!.version, text: 'A2' } },
    sender
  )
  expect(await history()).toMatchObject({ entries: [{ action: { task: 'Beheben' } }] })
  expect(await notesNow()).toMatchObject([{ status: 'open', text: 'A2' }])
})

it('lässt eine liegengebliebene Vormerkung keine neue Rückgabe sperren', async () => {
  const { decide, history, files } = await interrupted()
  await files.update(root, path, (current) => current.replace('stage: build', 'stage: verify'))
  // Der erste Versuch löst die Vormerkung auf; danach gilt die übergebene Fassung der Notiz.
  expect(await decide('Nochmal', [])).toMatchObject({ write: { kind: 'refused', reason: 'gone' } })
  expect(await decide('Nochmal', [])).toMatchObject({ write: { kind: 'saved' } })
  expect(await history()).toMatchObject({ entries: [{ action: { task: 'Beheben' } }, { action: { task: 'Nochmal' } }] })
})

it('nennt eine noch nicht zugestellte Frage im verknüpften Prüfchat als eigenen Grund', async () => {
  const { route, sender, notes, files } = await interrupted()
  const parts = route.parts as WorkflowParts
  const id = uid(2)
  // Die Zustellung der Frage blieb offen: Die Verknüpfung hält sie als `pending` (erweiterungen/27).
  const pending = { path, recipient: 'agent:tester', body: 'Frage', requestId: uid(3) }
  const link = { threadId: notes[0]!.id, pending }
  parts.reviewThreads = () => fakeReviewThreads({ root, id, links: [{ path, link }] })
  parts.returnSources = {
    sessions: async () => [],
    review: acceptedReview(parts.reviewProfile.files),
    trees: { viewsOf: () => [], details: vi.fn(), reviewDiff: vi.fn(), reviewText: vi.fn() }
  }
  await route.call(workflow.returnHistory, path, sender)
  await files.update(root, path, (text) => text.replace('stage: build', 'stage: verify'))
  const state = await route.call(workflow.reviewNotes, path, sender)
  const current = await files.readText(root, path)
  if ('reason' in state || 'reason' in current) throw Error('unlesbar')
  const chat = { environment: id, ticket: path, threadId: notes[0]!.id, eventKeys: [], messageIds: [] }
  const handoff = { bugs: [], proofs: [], assets: [], chat }
  const reply = await route.call(
    workflow.decide,
    {
      path,
      hash: files.hash.sha256OfText(current.text),
      notes: state.notes.filter((note) => note.status !== 'done'),
      action: { kind: 'return', task: 'Mit Chat', selected: [], handoff }
    },
    sender
  )
  expect(reply).toMatchObject({ write: { kind: 'refused' }, handedOff: false, chatPending: true })
})
