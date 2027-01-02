/**
 * Fortsetzen einer gestoppten Hintergrund-Session aus dem Agenten-Eingang
 * (design-studio/24, S10): Wie jedes Wecken bekommt sie vorher ein neues Token
 * für das Studio-Werkzeug, aber erst, wenn sie wirklich noch gestoppt ist.
 */
import { describe, expect, it, vi } from 'vitest'
import { resumeAutopilot } from '@src/main/sessions'
import { endedRun } from '@src/main/ipc/plugins/inbox/autopilot'
import type { BackgroundTurnControl } from '@src/main/ports/agent-provider'
import type { AttachId } from '@src/shared/claude/claude-cli'
import { absolutePath } from '@src/shared/brands'
import { sid } from '@tests/fakes/session-id'

const session = sid('11111111-1111-4111-8111-111111111111')
const stopped = 'bg-1' as AttachId

function background(order: string[]): BackgroundTurnControl {
  return {
    resumable: async () => ({ value: true }),
    stop: async () => ({ value: true }),
    async resume(_id, _attach, _cwd, _answer, stillStopped) {
      if (!(await stillStopped())) return { reason: 'failed' }
      order.push('resume')
      return { value: { attachId: 'bg-2' as AttachId, copy: false } }
    }
  }
}

describe('Lauf des Autopiloten zu einer Rückfrage (agent-inbox/13)', () => {
  it('ist erst mit dem Ende genau dieses Laufs zu Ende', () => {
    const ended = endedRun(() => [
      { sessionId: session, start: 1, end: 5 },
      { sessionId: session, start: 6 }
    ])
    const root = absolutePath('/repo')
    expect([1, 6, 9].map((startedAt) => ended(root, { sessionId: session, startedAt }))).toEqual([true, false, false])
  })
})

describe('Fortsetzen aus dem Agenten-Eingang weckt mit neuem Token (S10)', () => {
  it('erst das neue Token, dann `claude --bg --resume`', async () => {
    const order: string[] = []
    const wake = vi.fn(async () => void order.push('wake'))
    await resumeAutopilot(
      background(order),
      wake,
      () => true,
      session,
      stopped,
      'C:\\projekt',
      'Ja',
      async () => true
    )
    expect(wake).toHaveBeenCalledWith(session)
    expect(order).toEqual(['wake', 'resume'])
  })

  it('nicht mehr gestoppt: kein neues Token', async () => {
    const wake = vi.fn(async () => {})
    expect(
      await resumeAutopilot(
        background([]),
        wake,
        () => true,
        session,
        stopped,
        'C:\\projekt',
        'Ja',
        async () => false
      )
    ).toEqual({
      reason: 'failed'
    })
    expect(wake).not.toHaveBeenCalled()
  })
})
