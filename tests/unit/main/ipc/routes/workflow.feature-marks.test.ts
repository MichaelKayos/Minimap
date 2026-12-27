import { workflowStores } from '@tests/fakes/workflow-profile'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { workflow } from '@src/shared/contract/workflow'
import { defaultConfig } from '@src/shared/workflow/config'
import { routeWorkflow, type WorkflowParts } from '@src/main/ipc/routes/workflow'
import type { WindowConnection as Page } from '@src/main/ports/connection'
import { memoryFiles } from '@tests/fakes/memory-files'
import { routeHarness, type RouteHarness } from '@tests/support/route-harness'
import { titles } from './workflow-fakes'

// Die Schalter „Autopilot“ an Feature und Epic (always-on-agents/20) und „Fastlane“ am Feature (workflows/87): Eingabe, Schreiben, danach neu lesen.
const files = memoryFiles({})
const config = defaultConfig(titles, 'p', 'f', 'b')
const mocks = vi.hoisted(() => ({
  setFeatureMark: vi.fn(),
  refreshWorkflow: vi.fn(),
  /** In welcher Folge geschrieben und neu gelesen wurde. */
  order: [] as string[]
}))
vi.mock('@src/main/workflow/write-marks', () => ({ setFeatureMark: mocks.setFeatureMark }))
vi.mock('@src/main/workflow/repo-config', () => ({
  workflowConfigState: vi.fn(() => Promise.resolve({ config, source: 'repo', hash: 'h' })),
  writeRepoConfig: vi.fn()
}))

const sender = { kind: 'window', environment: '/ost' } as unknown as Page
const board = { state: { name: 'board' }, watch: { refreshWorkflow: mocks.refreshWorkflow } }
let route: RouteHarness<Page>

beforeEach(() => {
  vi.clearAllMocks()
  mocks.order.length = 0
  mocks.setFeatureMark.mockImplementation(async () => {
    await Promise.resolve()
    mocks.order.push('write')
    return [{ feature: 'acker', result: { kind: 'saved' } }]
  })
  mocks.refreshWorkflow.mockImplementation(() => mocks.order.push('refresh'))
  const parts = {
    ...workflowStores(),
    files,
    board,
    registry: {
      environmentOf: (page: { environment?: string }) =>
        page.environment ? { path: page.environment, name: '' } : null
    }
  } as unknown as WorkflowParts
  route = routeHarness<Page>((router) => routeWorkflow(router, parts))
})

describe('workflow.setFeatureAutopilot', () => {
  it('schreibt für die genannten Features in der Umgebung des Fensters und liest danach neu', async () => {
    const input = { autopilot: true, features: ['acker'] }
    expect(await route.call(workflow.setFeatureAutopilot, input, sender)).toEqual([
      { feature: 'acker', result: { kind: 'saved' } }
    ])
    expect(mocks.setFeatureMark).toHaveBeenCalledWith(
      expect.objectContaining({ state: board.state, files, environmentPath: '/ost', config }),
      'autopilot',
      true,
      { features: ['acker'] }
    )
    expect(mocks.order).toEqual(['write', 'refresh'])
    expect(mocks.refreshWorkflow).toHaveBeenCalledWith(sender)
  })

  it('nimmt auch ein Epic', async () => {
    await route.call(workflow.setFeatureAutopilot, { autopilot: false, epic: 'farm' }, sender)
    expect(mocks.setFeatureMark).toHaveBeenCalledWith(expect.anything(), 'autopilot', false, { epic: 'farm' })
  })

  it('weist eine ungültige Eingabe ab, ohne zu schreiben oder neu zu lesen', async () => {
    const invalid = [
      { autopilot: 'ja', features: ['acker'] },
      { autopilot: true, features: [''] },
      { autopilot: true, features: ['x'.repeat(201)] },
      { autopilot: true }
    ]
    for (const input of invalid) {
      await expect(route.call(workflow.setFeatureAutopilot, input as never, sender)).rejects.toThrow()
    }
    expect(mocks.setFeatureMark).not.toHaveBeenCalled()
    expect(mocks.refreshWorkflow).not.toHaveBeenCalled()
  })
})

describe('workflow.setFeatureFastlane', () => {
  it('schreibt die Marke der genannten Features und liest danach neu', async () => {
    await route.call(workflow.setFeatureFastlane, { fastlane: true, features: ['acker'] }, sender)
    expect(mocks.setFeatureMark).toHaveBeenCalledWith(expect.anything(), 'fastlane', true, { features: ['acker'] })
    expect(mocks.order).toEqual(['write', 'refresh'])
  })

  it('kennt kein Epic', async () => {
    const input = { fastlane: true, epic: 'farm' }
    await expect(route.call(workflow.setFeatureFastlane, input as never, sender)).rejects.toThrow()
    expect(mocks.setFeatureMark).not.toHaveBeenCalled()
  })
})
