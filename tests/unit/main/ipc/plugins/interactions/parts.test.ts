// Zusammenbau der Interaktionsseiten: Änderungen gehen gesammelt und ohne Pfad an die Fenster.
import { afterEach, describe, expect, it, vi } from 'vitest'
import { CHANGE_BATCH_MS, composeInteractions } from '@src/main/ipc/plugins/interactions/parts'
import { createInteractionStore } from '@src/main/adapters/app-data/interaction-store'
import { Scope } from '@src/main/lifecycle'
import type { AppFiles } from '@src/main/host'
import { createConnectionScopes } from '@src/main/page/connection-scope'
import { memoryAppData } from '@tests/fakes/app-data'

afterEach(() => void vi.useRealTimers())

describe('interactions.changed', () => {
  it('sammelt Änderungen und sendet sie ohne Pfad, höchstens einmal je Sammelzeit', async () => {
    vi.useFakeTimers()
    const log = { error: vi.fn(), warn: vi.fn(), info: vi.fn(), debug: vi.fn() }
    const lifecycle = new Scope(log)
    const { appData } = memoryAppData()
    const core = composeInteractions(
      {
        platform: { id: 'linux' },
        interactionStore: (data) => createInteractionStore(data),
        canonicalPath: async (path) => path
      },
      {
        appData,
        appFiles: {} as AppFiles,
        log,
        own: lifecycle.own,
        places: () => ({ environments: [], rootsOf: () => [] })
      }
    )
    const sent: unknown[] = []
    const { scopeOf } = createConnectionScopes(log.error, lifecycle)
    core.frame({ scopeOf, broadcast: (_entry, value) => void sent.push(value) })
    const caller = {
      environmentId: '/projekt',
      principal: 'claude',
      sessionId: '11111111-1111-4111-8111-111111111111',
      runId: 'r1'
    } as Parameters<typeof core.controller.call>[0]
    const content = {
      type: 'custom',
      package: 'fragen',
      question: {
        id: 'q',
        options: [
          { id: 'a', label: 'A' },
          { id: 'b', label: 'B' }
        ]
      }
    }
    for (const requestKey of ['k1', 'k2', 'k3'])
      await core.controller.call(
        caller,
        { tool: 'create_interaction', input: { requestKey, content } } as Parameters<typeof core.controller.call>[1],
        new AbortController().signal
      )
    expect(sent).toEqual([])
    await vi.advanceTimersByTimeAsync(CHANGE_BATCH_MS)
    expect(sent).toEqual([{}])
    lifecycle.dispose()
  })
})
