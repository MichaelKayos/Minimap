// Ein freigegebener Autopilot-Lauf läuft über den echten Fortsetzungsweg der Inbox weiter (agent-driven-interactions/22):
// `resumeQuestion` startet `claude --bg --resume` mit genau Session, gestoppter Job-ID, Worktree und dem Auftrag aus
// dem Katalog. Hintergrundaufträge und Sessions sind Ersatz, kein echter Prozess.
import { describe, expect, it, vi } from 'vitest'
import { createAutopilotDecisions, type AutopilotQuestionSessions } from '@src/main/agent-inbox'
import { createAutopilotDecisionStore } from '@src/main/adapters/app-data/decision-store'
import { decisionBody } from '@src/main/ipc/plugins/inbox/autopilot'
import { resumeQuestion } from '@src/main/ipc/plugins/inbox/resume'
import type { BackgroundTurnControl } from '@src/main/ports/agent-provider'
import { absolutePath } from '@src/shared/brands'
import { messages } from '@src/shared/i18n/current'
import { memoryAppData } from '@tests/fakes/app-data'
import { aid, sid } from '@tests/fakes/session-id'
import { createFakeDecisions } from '@tests/fakes/workflow-decisions'

const root = absolutePath('/repo')
const cwd = absolutePath('/repo/.worktrees/07')
const sessionId = sid('00000000-0000-4000-8000-000000000007')
const stoppedId = aid('lauf7')

describe('Fortsetzen eines freigegebenen Autopilot-Laufs über die Inbox', () => {
  it('startet genau einmal mit Session, gestoppter Job-ID, Worktree und dem Auftrag aus dem Katalog', async () => {
    const runs = createAutopilotDecisionStore(memoryAppData().appData, { error: vi.fn() }, 'posix')
    const decisions = createFakeDecisions(String(root), 'release-7')
    let state: Awaited<ReturnType<AutopilotQuestionSessions['inspect']>> = { state: 'free', attachId: stoppedId }
    const inspect = vi.fn<AutopilotQuestionSessions['inspect']>(async () => state)
    const background: BackgroundTurnControl = {
      resumable: async () => ({ value: true }),
      stop: vi.fn(async () => {
        state = { state: 'stopped', attachId: stoppedId }
        return { value: true as const }
      }),
      resume: vi.fn<BackgroundTurnControl['resume']>(async (_id, _job, _cwd, _body, stillStopped) => {
        if (!(await stillStopped())) return { reason: 'unavailable' }
        state = { state: 'busy' }
        return { value: { attachId: aid('lauf7b'), copy: false } }
      })
    }
    const service = createAutopilotDecisions({
      runs,
      sessions: {
        lease: async (_id, work) => work(),
        takeOver: async (_id, stop) => stop(),
        isTyping: () => false,
        inspect,
        resumable: () => background.resumable(sessionId, stoppedId, cwd),
        stop: (_run, attachId) => background.stop(attachId, cwd),
        resume: resumeQuestion({
          accountStop: () => undefined,
          sessions: () => ({
            sessionRegister: { commands: { permits: () => true } },
            sessionIdOfAttachId: async () => sessionId,
            sessionHistory: async () => ({ value: [] })
          }),
          background,
          automation: undefined,
          inspect
        })
      },
      decisions: () => decisions.port,
      body: decisionBody
    })
    const request = {
      ticket: '.scratch/feature/issues/07.md',
      startedAt: 1,
      checkout: null,
      cwd,
      sessionId,
      actor: 'agent:orchestrator',
      interactionId: 'release-7',
      release: { field: 'optionId', values: ['yes'] }
    }
    expect(await service.wait(root, request)).toBe('registered')
    for (let i = 0; i < 3; i++) await service.tick(root)
    expect((await runs.list(root))[0]?.phase).toBe('waiting')
    decisions.answer('yes')
    for (let i = 0; i < 3; i++) await service.tick(root)
    expect((await runs.list(root))[0]?.phase).toBe('resumed')
    expect(background.resume).toHaveBeenCalledExactlyOnceWith(
      sessionId,
      stoppedId,
      cwd,
      messages().inboxBackground.decisionAnswered('release-7', 1),
      expect.any(Function)
    )
  })
})
