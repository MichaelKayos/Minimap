import { jsonBoardConfig } from '@src/main/adapters/app-data/board-config'
import { automationStore } from '@src/main/adapters/app-data/automation-store'
import { it, expect, vi } from 'vitest'
import { absolutePath } from '@src/shared/brands'
import { nativeAppData } from '@tests/fakes/native-app-data'
import { memoryFiles } from '@tests/fakes/memory-files'
import { scheduledChecks } from '@src/main/ipc/routes/native-automation'
import { createWorkflowReader } from '@src/main/workflow/read'
import { routeHarness } from '@tests/support/route-harness'
import { native } from '@src/shared/contract/native'
import { createConnectionScopes } from '@src/main/page/connection-scope'
import { windowConnectionId, type WindowConnection as Page } from '@src/main/ports/connection'
import { routeNative } from '@src/main/ipc/routes/native'
import { page, setup } from './native-harness'

const root = absolutePath('/root')
const id = '0051bde4-dcd3-4146-8583-cc9eae13a58a'
const tickets = { minutes: 15, instruction: 'Test', kind: 'tickets' } as const
it('verwehrt fremden Fenstern und anderen Projektordnern den Zugriff', async ({ onTestFinished }) => {
  const { sessions, open } = setup()
  const { sessionId } = await open()
  const a = page(1),
    b = page(2)
  const jobs = scheduledChecks({
    nativeSessions: sessions,
    automations: automationStore(nativeAppData()),
    boardConfig: jsonBoardConfig({
      removeHistoryVersion: vi.fn(),
      ...nativeAppData(),
      read: vi.fn(() => ({ ok: true, value: undefined }) as const),
      setKey: vi.fn(() => ({ ok: true }) as const)
    }),
    registry: { environmentPages: () => [{ page: a, environment: { name: 'Root', path: root } }] },
    files: memoryFiles({
      '.scratch/tasks/issues/01-ready.md': '# 01: Bereit\n\n**Status:** ready-for-agent\n',
      '.scratch/tasks/issues/02-blocked.md': '# 02: Blockiert\n\n**Status:** ready-for-agent\n\n**Blocked by:** 01\n',
      '.scratch/tasks/issues/03-review.md': '---\nstage: verify\n---\n# 03: Review\n\n**Status:** ready-for-agent\n'
    }),
    board: { state: { readWorkflow: createWorkflowReader() } }
  })
  onTestFinished(() => {
    jobs.dispose()
    sessions.dispose()
  })
  const registry = {
    environmentOf: ({ id }: Pick<Page, 'id'>) => ({
      name: 'Test',
      path: id === windowConnectionId(3) ? absolutePath('/other') : root
    })
  }
  const scopes = createConnectionScopes(vi.fn())
  const { call } = routeHarness<Page>((router) =>
    routeNative(router, sessions, registry, scopes.scopeOf, undefined, jobs)
  )
  await call(native.snapshot, sessionId, a)
  const input = { action: 'save', sessionId, id, revision: 0, confirmed: true, config: tickets } as const
  expect(await call(native.automation, input, b)).toEqual({ reason: 'busy' })
  expect(await call(native.automations, sessionId, page(3))).toEqual({ reason: 'missing' })
  expect(await call(native.automation, input, a)).toHaveProperty('value.0.enabled', true)
  const run = await call(native.automation, { action: 'run', id, sessionId, revision: 1, confirmed: true }, a)
  expect(run).toHaveProperty('value.0.last.items', ['.scratch/tasks/issues/01-ready.md · Bereit'])
  expect(a.send).toHaveBeenCalledWith(
    native.automationNotice.channel,
    expect.objectContaining({ state: 'findings', sessionId })
  )
})
