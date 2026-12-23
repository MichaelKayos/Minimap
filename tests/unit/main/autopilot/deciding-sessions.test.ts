// Welche Sessions gerade eine Entscheidung des Autopiloten abwarten (agent-driven-interactions/22, Q94): die mit
// offener Anmeldung, nicht die beendeter Läufe.
import { describe, expect, it } from 'vitest'
import { decidingSessions } from '@src/main/autopilot'
import type { AutopilotDecisionRun } from '@src/main/ports/autopilot-decisions'
import { absolutePath } from '@src/shared/brands'
import { sid } from '@tests/fakes/session-id'

const root = absolutePath('/repo')
const run: AutopilotDecisionRun = {
  ticket: '.scratch/feature/issues/01.md',
  startedAt: 1000,
  checkout: null,
  cwd: absolutePath('/repo/.worktrees/01'),
  sessionId: sid('00000000-0000-4000-8000-000000000001'),
  actor: 'agent:orchestrator',
  interactionId: 'release-1',
  release: { field: 'optionId', values: ['yes'] },
  phase: 'waiting'
}

describe('Sessions mit offener Entscheidung', () => {
  it('nennt die Sessions mit offener Anmeldung, nicht die beendeter Läufe (Q94)', async () => {
    const other = sid('00000000-0000-4000-8000-000000000002')
    const runs = [run, { ...run, sessionId: other, interactionId: 'release-2', phase: 'resumed' as const }]
    expect(await decidingSessions({ list: async () => runs }, root)).toEqual([run.sessionId])
  })
})
