// Wurzel der Prüfnotizen über die Fähigkeit review-threads (erweiterungen/27, Entscheidung 3, Offen 1 a und 2 a):
// Ohne Anbieter oder mit `none` liegen die Notizen im Fensterordner. Antwortet `root` mit `unavailable` oder
// `unresolved`, schreibt der Workflow nichts in den Fensterordner; Notizen und Verlauf der Rückgaben sind
// `unavailable`.
import { it, expect, vi } from 'vitest'
import { absolutePath, entryPath } from '@src/shared/brands'
import { workflow } from '@src/shared/contract/workflow'
import { workflowStores } from '@tests/fakes/workflow-profile'
import { fakePage } from '@tests/fakes/connection'
import { fakeReviewThreads } from '@tests/fakes/review-threads'
import { memoryFiles } from '@tests/fakes/memory-files'
import { routeHarness } from '@tests/support/route-harness'
import type { WindowConnection as Page } from '@src/main/ports/connection'
import { routeWorkflow, type WorkflowParts } from '@src/main/ipc/routes/workflow'
import type { ReviewThreadsMain } from '@src/main/workflow'

const window = absolutePath('/test')
const other = absolutePath('/anderswo')
const path = entryPath('.scratch/alpha/issues/02-test.md')
const note = { kind: 'note', anchor: { kind: 'ticket' }, text: 'Bitte prüfen', revision: 'v1' } as const
const sender = fakePage(2)

function setup(threads: () => ReviewThreadsMain | undefined) {
  const parts = {
    files: memoryFiles({}),
    ...workflowStores(),
    registry: { environmentOf: () => ({ path: window, name: 'Test' }) },
    reviewThreads: threads,
    board: { state: {}, watch: { refreshWorkflow: vi.fn() } }
  } as unknown as WorkflowParts
  const route = routeHarness<Page>((router) => routeWorkflow(router, parts))
  const create = () => route.call(workflow.changeReviewNotes, { path, change: { kind: 'create', note } }, sender)
  const texts = async () => {
    const read = await route.call(workflow.reviewNotes, path, sender)
    return 'reason' in read ? read : read.notes.map((entry) => entry.text)
  }
  return { parts, route, create, texts }
}

const windowCases: [string, () => ReviewThreadsMain | undefined][] = [
  ['ohne Anbieter', () => undefined],
  ['mit none', () => fakeReviewThreads({ reason: 'none' })]
]

it.each(windowCases)('legt die Notizen %s in den Fensterordner', async (_, threads) => {
  const app = setup(threads)
  expect(await app.create()).not.toHaveProperty('reason')
  expect(await app.texts()).toEqual(['Bitte prüfen'])
  // Dieselben Daten über die Wurzel des Fensters gelesen: Die Notiz liegt dort, nicht anderswo.
  app.parts.reviewThreads = () => fakeReviewThreads({ root: window })
  expect(await app.texts()).toEqual(['Bitte prüfen'])
  app.parts.reviewThreads = () => fakeReviewThreads({ root: other })
  expect(await app.texts()).toEqual([])
})

it.each(['unavailable', 'unresolved'] as const)(
  'schreibt bei %s nichts in den Fensterordner; Notizen und Verlauf sind unavailable',
  async (reason) => {
    const app = setup(() => fakeReviewThreads({ reason }))
    expect(await app.create()).toEqual({ reason: 'unavailable' })
    expect(await app.texts()).toEqual({ reason: 'unavailable' })
    expect(await app.route.call(workflow.returnHistory, path, sender)).toEqual({ reason: 'unavailable' })
    app.parts.reviewThreads = () => undefined
    expect(await app.texts()).toEqual([])
  }
)
