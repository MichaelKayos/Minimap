/**
 * Der Grund, aus dem eine Antwort an einen Lauf des Autopiloten sicher nicht hinausging, steht am Fragelauf
 * (cli-aufrufe/53, offen aus 20): zu langer Text und jeder Grund des Startdiensts und der Session (agent-inbox/62).
 */
import { expect, it, vi } from 'vitest'
import { afterResume } from '@src/main/agent-inbox/session-hold'
import { resumeQuestion } from '@src/main/ipc/plugins/inbox/resume'
import type { BackgroundTurnControl } from '@src/main/ports/agent-provider'
import type { AutopilotQuestionRun } from '@src/main/ports/autopilot-questions'
import { absolutePath } from '@src/shared/brands'
import { RUN_REFUSALS } from '@src/shared/cli-calls/types'
import { aid, sid } from '@tests/fakes/session-id'

const root = absolutePath('/repo')
const run: AutopilotQuestionRun = {
  ticket: 't.md',
  startedAt: 1,
  checkout: null,
  cwd: root,
  sessionId: sid('00000000-0000-4000-8000-000000000007'),
  actor: 'agent:orchestrator',
  threadId: 't',
  questionId: 'q',
  line: 1,
  phase: 'resuming',
  stoppedId: aid('lauf7'),
  answer: { id: 'a', body: 'Ja bitte' }
}
type Outcome = Awaited<ReturnType<BackgroundTurnControl['resume']>>
const resume = (outcome: Outcome) =>
  resumeQuestion({
    accountStop: () => undefined,
    automation: undefined,
    sessions: () => ({
      sessionRegister: { commands: { permits: () => true } },
      sessionIdOfAttachId: async () => run.sessionId,
      sessionHistory: async () => ({ reason: 'missing' })
    }),
    inspect: async () => ({ state: 'stopped', attachId: run.stoppedId! }),
    background: {
      resumable: vi.fn(),
      stop: vi.fn(),
      resume: async (_id, _job, _cwd, _body, stillStopped) => {
        await stillStopped()
        return outcome
      }
    }
  })(root, run, () => true)

it.each(RUN_REFUSALS)('hält %s am Lauf fest', async (reason) => {
  const sent = await resume({ reason })
  expect(sent).toEqual({ reason })
  expect(afterResume(sent)).toEqual({ phase: 'uncertain', failure: reason })
})

it('nennt keinen Grund, wenn offen ist, ob die Antwort ankam, und setzt sonst fort', async () => {
  for (const reason of ['unclear', 'failed', 'unavailable'] as const)
    expect(afterResume(await resume({ reason }))).toEqual({ phase: 'uncertain' })
  expect(afterResume(await resume({ value: { attachId: aid('neu7'), copy: false } }))).toEqual({
    phase: 'resumed',
    resumedAt: expect.any(Number)
  })
  expect(afterResume({ reason: 'not-sent' })).toEqual({ phase: 'waiting' })
})
