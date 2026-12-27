import { it, expect, vi } from 'vitest'
import { catalogueTexts } from '@src/shared/prompts/text-of'
import { routeHarness } from '@tests/support/route-harness'
import { memoryFiles } from '@tests/fakes/memory-files'
import { fakePage } from '@tests/fakes/connection'
import { absolutePath } from '@src/shared/brands'
import type { WindowConnection as Page } from '@src/main/ports/connection'
import { ConnectionScope } from '@src/main/page/connection-scope'
import type { TurnInput, TurnEvent } from '@src/shared/agent-provider'
import { routeWorkflowAssistant } from '@src/main/ipc/routes/workflow-assistant'
import { workflowAssistant } from '@src/shared/contract/workflow-assistant'

it('bindet die einmalige Freigabe und Lesesession an das Projekt des Absenders', async () => {
  const root = absolutePath('/a')
  const page = fakePage(5)
  const scope = new ConnectionScope(vi.fn())
  const message = vi.fn(async () => 1)
  const started = vi.fn()
  const { call } = routeHarness<Page>((router) =>
    routeWorkflowAssistant(router, {
      provider: {
        id: 'local',
        authStatus: async () => 'signed-in',
        turns: {
          async *startTurn(input: TurnInput): AsyncGenerator<TurnEvent> {
            started()
            expect(input.cwd).toBe(root)
            yield { kind: 'started' }
            yield { kind: 'session-bound', sessionId: input.session.id }
            yield { kind: 'text-delta', text: 'Entwurf' }
            yield {
              kind: 'result',
              decision: {
                kind: 'reply',
                body: JSON.stringify({ changes: [{ kind: 'task', type: 'prompt', name: 'Test', skill: 'review' }] })
              }
            }
          }
        }
      },
      lease: async (_, work) => work(),
      promptText: catalogueTexts('en'),
      registry: { environmentOf: () => ({ name: 'Test', path: root }) },
      scopeOf: () => scope,
      dialog: { message },
      files: memoryFiles({ '.claude/skills/review/SKILL.md': '# Review' })
    })
  )
  const request = {
    mode: 'draft' as const,
    instructions: 'Erzeuge einen Ablauf',
    definition: { id: 'd', name: 'Test', nodes: [], lanes: [], flows: [] }
  }
  const ask = () => call(workflowAssistant.ask, request, page)
  expect(await ask()).toMatchObject({ changes: [{ unresolved: [] }] })
  expect(message).toHaveBeenCalledWith(page, expect.objectContaining({ defaultId: 0, cancelId: 0 }))
  message.mockImplementationOnce(async () => {
    scope.dispose()
    return 1
  })
  expect(await ask()).toEqual({ reason: 'denied' })
  expect(started).toHaveBeenCalledOnce()
})
