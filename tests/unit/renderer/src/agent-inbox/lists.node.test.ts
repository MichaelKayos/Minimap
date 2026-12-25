/** Die Listen der Inbox: der Stand der Minimap-Agenten zählt wie eine Zustellung (AGENT-16). */
import { describe, expect, it } from 'vitest'
import { inboxLists } from '@src/renderer/src/agent-inbox/lists'
import { inboxRows } from '@src/renderer/src/agent-inbox/threads'
import { SHIPPED_AGENT_ADDRESS } from '@src/shared/agent-profiles/shipped-agent'
import type { AgentOverview, AgentWork } from '@src/shared/contract/minimap-agents'
import { message, snapshot, uid } from '@tests/fakes/inbox-snapshot'

const chat = uid(901)
const asked = message(1, { threadId: chat, to: [SHIPPED_AGENT_ADDRESS], kind: 'message', expectsResponse: false })
const other = message(2, { threadId: uid(902), createdAt: '2026-12-12T00:00:00Z' })
const data = snapshot([asked, other])

function lists(patch: Partial<AgentOverview>, shown = data) {
  const agent: AgentOverview = { id: 'assistant', name: 'Minimap', status: 'waiting', brain: true, ...patch }
  const all = inboxLists(inboxRows(shown, new Set()), [], [], [], new Set(), [], [agent])
  const ids = (rows: typeof all.all) => rows.map((row) => row.thread.id)
  return {
    running: ids(all.running),
    failed: ids(all.failed),
    halted: ids(all.halted),
    groups: all.all.map((row) => [row.thread.id, row.group])
  }
}
const work = (state: AgentWork['state']) => ({ work: [{ chat, message: asked.id, state }] })
const none = { running: [], failed: [], halted: [] }

describe('Stand der Minimap-Agenten in den Listen', () => {
  it('stellt einen Chat, in dem der Agent denkt, unter „In Arbeit“', () => {
    expect(lists({ status: 'thinking', ...work('running') })).toEqual({
      ...none,
      running: [chat],
      groups: [
        [chat, 'running'],
        [other.threadId, 'others']
      ]
    })
  })

  it('stellt gescheiterte Gedanken unter „gescheitert“, wartende und abgebrochene nirgends hin', () => {
    expect(lists({ status: 'brain-failed', ...work('failed') })).toMatchObject({ ...none, failed: [chat] })
    for (const state of ['queued', 'canceled'] as const) expect(lists(work(state)), state).toMatchObject(none)
  })

  it('stellt eine Nachricht, die ein ruhender Agent nicht liest, unter „angehalten“, bis sie beantwortet ist', () => {
    const rests = { status: 'journal-unavailable' } as const
    expect(lists(rests)).toMatchObject({ ...none, halted: [chat] })
    const answer = message(3, { threadId: chat, from: SHIPPED_AGENT_ADDRESS, to: ['human:owner'], replyTo: asked.id })
    expect(lists(rests, snapshot([asked, answer, other]))).toMatchObject(none)
  })
})
