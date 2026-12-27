// Zusammenbau der Veröffentlichungsprüfung (agent-driven-interactions/12): Mit Paketen geht jede Custom-Seite erst
// durch die Prüfung, und der Start räumt Reste früherer Läufe weg.
import { describe, expect, it, vi } from 'vitest'
import { composeInteractions } from '@src/main/ipc/plugins/interactions/parts'
import { Scope } from '@src/main/lifecycle'
import type { AppFiles } from '@src/main/host'
import { memoryAppData } from '@tests/fakes/app-data'
import { fakeInteractionPackages } from '@tests/fakes/interaction-packages'
import { fakePackageDrafts } from '@tests/fakes/package-drafts'
import { sid } from '@tests/fakes/session-id'
import * as v from 'valibot'
import { interactionRequestSchema } from '@src/shared/interactions/mcp'
import { absolutePath } from '@src/shared/brands'
import { interactionProfileOf } from '@tests/fakes/interaction-profile'

describe('Veröffentlichungsprüfung im Zusammenbau', () => {
  it('prüft Custom-Seiten vor dem Controller und räumt beim Start auf', async () => {
    const log = { error: vi.fn(), warn: vi.fn(), info: vi.fn(), debug: vi.fn() }
    const drafts = fakePackageDrafts()
    const sweep = vi.spyOn(drafts, 'sweep')
    const packages = { ...fakeInteractionPackages(), read: vi.fn(), ...drafts }
    const core = composeInteractions(
      {
        platform: { id: 'linux' },
        interactionPackages: () => packages
      },
      {
        profile: interactionProfileOf(memoryAppData().appData),
        appFiles: {} as AppFiles,
        log,
        own: new Scope(log).own,
        runs: () => []
      }
    )
    expect(sweep).toHaveBeenCalledTimes(1)
    const content = {
      type: 'custom',
      package: 'fehlt',
      question: {
        id: 'q',
        options: [
          { id: 'a', label: 'A' },
          { id: 'b', label: 'B' }
        ]
      }
    }
    const caller = {
      environmentId: absolutePath('/projekt'),
      workdir: absolutePath('/projekt'),
      principal: 'claude',
      sessionId: sid('11111111-1111-4111-8111-111111111111'),
      runId: 'r1'
    }
    const request = v.parse(interactionRequestSchema, {
      tool: 'create_interaction',
      input: { requestKey: 'k1', title: 'Paket', content }
    })
    const refused = await core.agentController.call(caller, request, new AbortController().signal)
    expect(refused).toMatchObject({ reason: 'check_failed', check: { findings: [{ kind: 'missing_package' }] } })
    expect(core.controller.book().interactions).toEqual({})
  })
})
