// Welche Sessions gerade eine Entscheidung des Autopiloten abwarten (agent-driven-interactions/22, Q94): die mit
// offener Anmeldung, nicht die beendeter Läufe.
import { describe, expect, it } from 'vitest'
import { decidingSessions, resumedSessions, unsentDecisions } from '@src/main/autopilot'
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

  it('nennt eben fortgesetzte Sessions beider Speicher eine Minute lang (agent-inbox/13)', async () => {
    const other = sid('00000000-0000-4000-8000-000000000002')
    const back = { ...run, phase: 'resumed' as const, resumedAt: 5_000 }
    const runs = { list: async () => [{ ...back, resumedAt: 1_000 }, back] }
    const asked = {
      list: async () => [
        { ...back, sessionId: other, line: 1, threadId: 'chat', questionId: 'frage' },
        { ...run, sessionId: other, phase: 'waiting' as const, line: 2, threadId: 'chat', questionId: 'frage-2' }
      ]
    }
    expect(await resumedSessions(runs, root, asked, 6_000)).toEqual([
      { sessionId: run.sessionId, until: 65_000 },
      { sessionId: other, until: 65_000 }
    ])
    expect(await resumedSessions(runs, root, asked, 65_000)).toEqual([])
  })

  it('nennt nicht gesendete Entscheidungen mit Grund, je Session nur nach ihrem letzten Lauf', async () => {
    const other = sid('00000000-0000-4000-8000-000000000002')
    const unsent = { ...run, phase: 'uncertain' as const, failure: 'flag-unknown' as const }
    const runs = [unsent, { ...unsent, sessionId: other }, { ...run, sessionId: other, interactionId: 'release-2' }]
    expect(await unsentDecisions({ list: async () => runs }, root)).toEqual([
      { id: 'release-1:1000', sessionId: run.sessionId, failure: 'flag-unknown' }
    ])
    expect(await unsentDecisions({ list: async () => [{ ...run, phase: 'uncertain' }] }, root)).toEqual([])
  })
})
