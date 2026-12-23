// Der Bericht der Veröffentlichungsprüfung erreicht den Agenten (agent-driven-interactions/12, Q64): über Gateway,
// Pipe und MCP-Prozess als Werkzeugfehler `check_failed` samt Bericht; fremde Felder fallen unterwegs weg.
import { afterEach, describe, expect, it } from 'vitest'
import { publicationReport } from '@src/shared/interactions/publication-report'
import { refuse } from '@src/shared/interactions/reasons'
import type { InteractionController } from '@src/main/ports/interaction-controller'
import { choice, startHarness, type Harness } from './harness'

let harness: Harness | undefined
afterEach(() => harness?.dispose())

const report = publicationReport({
  paths: [],
  resources: [{ kind: 'foreign_resource', file: 'index.html' }],
  answer: [],
  model: { skipped: 'not_applicable' },
  render: { skipped: 'prerequisite_failed' }
})

describe('Bericht über die Pipe', () => {
  it('kommt mit check_failed beim Agenten an', async () => {
    const controller: InteractionController = {
      call: async () => ({ ...refuse('check_failed', '/content'), check: report })
    }
    harness = await startHarness(controller)
    const agent = await harness.agent()
    const reply = await agent.call('create_interaction', choice('k1'))
    expect(reply.isError).toBe(true)
    expect(reply.structured).toEqual({ reason: 'check_failed', path: '/content', check: report })
  })
})
