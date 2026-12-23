import { workflowStores } from '@tests/fakes/workflow-profile'
import { it, expect, vi } from 'vitest'
import { absolutePath, entryPath } from '@src/shared/brands'
import { workflow } from '@src/shared/contract/workflow'
import { memoryAppData } from '@tests/fakes/app-data'
import { fakePage } from '@tests/fakes/connection'
import { routeHarness } from '@tests/support/route-harness'
import { routeWorkflow, type WorkflowParts } from '@src/main/ipc/routes/workflow'
import { createWorkflowReader } from '@src/main/workflow/read'
import { createReviewHistory } from '@src/main/adapters/app-data/review-history'
import { memoryFiles } from '@tests/fakes/memory-files'
import type { WindowConnection as Page } from '@src/main/ports/connection'

it('unterscheidet Wiederöffnen und Rückgabe und zählt keinen Schreibkonflikt', async () => {
  const root = absolutePath('/test')
  const path = entryPath('.scratch/alpha/issues/02-test.md')
  const text = '---\nstage: verify\nresolved_from: ready-for-agent\n---\n# 02: Test\n\n**Status:** resolved\n'
  const files = memoryFiles({ [path]: text })
  const { appData } = memoryAppData()
  const sender = fakePage(2)
  let at = 100
  const reviewHistory = createReviewHistory(appData, () => at)
  const parts = {
    files,
    ...workflowStores(appData),
    registry: { environmentOf: () => ({ path: root, name: 'Test' }) },
    board: { state: { reviewHistory, readWorkflow: createWorkflowReader() }, watch: { refreshWorkflow: vi.fn() } }
  } as unknown as WorkflowParts
  const route = routeHarness<Page>((router) => routeWorkflow(router, parts))
  expect(await route.call(workflow.setReviewHistory, true, sender)).toEqual({ enabled: true, events: [] })
  const reopened = await route.call(
    workflow.update,
    { path, hash: files.hash.sha256OfText(text), change: { kind: 'reopen' } },
    sender
  )
  if (reopened.kind !== 'saved') throw Error(reopened.kind)
  const decide = (hash: string) =>
    route.call(
      workflow.decide,
      { path, hash, notes: [], action: { kind: 'return', task: 'Vertraulicher Text', selected: [] } },
      sender
    )
  expect(await decide('veraltet')).toMatchObject({ write: { kind: 'changed' } })
  at++
  expect(await decide(reopened.ticket.hash)).toMatchObject({ write: { kind: 'saved' } })
  const history = await route.call(workflow.reviewHistory, undefined, sender)
  expect(history).toMatchObject({
    events: [
      { at: 100, kind: 'reopened' },
      { at: 101, kind: 'objection' }
    ]
  })
  expect(JSON.stringify(history)).not.toContain('Vertraulich')
})
