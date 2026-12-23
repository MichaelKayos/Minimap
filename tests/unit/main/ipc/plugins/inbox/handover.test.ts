// Die Inbox als Port der Übergabe (agent-driven-interactions/21, Q29): Empfänger sind Agenten mit Claude Code, nicht
// abgeschaltet und mit der Session ihres letzten Zugs. Zugestellt wird als neues Gespräch `handoff` an genau den
// gewählten Agenten, in der beschreibbaren Wurzel. Alles mit Fakes, nie mit einer echten Inbox oder einem Lauf.
import * as v from 'valibot'
import { describe, expect, it, vi } from 'vitest'
import { inboxHandover } from '@src/main/ipc/plugins/inbox/handover'
import { agentProfileSchema } from '@src/shared/agent-profiles/model'
import type { InboxSnapshot } from '@src/shared/agent-inbox/model'
import { absolutePath } from '@src/shared/brands'
import { sid } from '@tests/fakes/session-id'

const ROOT = absolutePath('/projekt')
const profile = (id: string, extra: Record<string, unknown> = {}) =>
  v.parse(agentProfileSchema, { id, name: id.toUpperCase(), body: '', ...extra })
const snapshot = (profiles: ReturnType<typeof profile>[]): InboxSnapshot => ({
  revision: 1,
  baseline: 0,
  threads: [],
  profiles,
  diagnostics: []
})
const delivery = (recipient: string, sessionId: string | undefined, updatedAt: number) => ({
  id: '00000000-0000-4000-8000-000000000001',
  threadId: '00000000-0000-4000-8000-000000000002',
  messageId: '00000000-0000-4000-8000-000000000003',
  recipient,
  status: 'completed' as const,
  attempt: 1,
  updatedAt,
  ...(sessionId && { sessionId: sid(sessionId) })
})

function setup(
  profiles = [
    profile('pruefer'),
    profile('aus', { activation: 'disabled' }),
    profile('gem', { provider: 'gemini' }),
    profile('neu')
  ]
) {
  const create = vi.fn(() => Promise.resolve({ ok: true as const, id: '00000000-0000-4000-8000-0000000000aa' }))
  const port = inboxHandover({
    current: (root) => (root === ROOT ? snapshot(profiles) : undefined),
    deliveries: () =>
      Promise.resolve({
        deliveries: [
          delivery('pruefer', 's-alt', 1),
          delivery('pruefer', 's-neu', 5),
          delivery('pruefer', undefined, 9),
          delivery('aus', 's-aus', 1),
          delivery('gem', 's-gem', 1)
        ]
      }),
    writable: (context) => Promise.resolve(context),
    writer: { create }
  })
  return { port, create }
}

describe('Empfänger aus der Inbox', () => {
  it('nennt nur aktive Agenten mit Claude Code und der Session ihres letzten Zugs', async () => {
    const { port } = setup()
    expect(await port.recipients(ROOT)).toEqual([
      { agent: 'agent:pruefer', name: 'PRUEFER', principal: 'claude', sessionId: sid('s-neu') }
    ])
  })

  it('kennt ohne beschreibbare Wurzel niemanden', async () => {
    const port = inboxHandover({
      current: () => snapshot([profile('pruefer')]),
      deliveries: () => Promise.resolve({ deliveries: [delivery('pruefer', 's1', 1)] }),
      writable: () => Promise.resolve(undefined),
      writer: { create: vi.fn() }
    })
    expect(await port.recipients(ROOT)).toEqual([])
  })
})

describe('Zustellung', () => {
  it('schreibt ein Gespräch handoff an genau den gewählten Agenten', async () => {
    const { port, create } = setup()
    const notice = {
      agent: 'agent:pruefer',
      title: 'T',
      body: 'B',
      idempotencyKey: '00000000-0000-4000-8000-0000000000bb'
    }
    expect(await port.deliver(ROOT, notice)).toBe(true)
    expect(create).toHaveBeenCalledWith(ROOT, {
      idempotencyKey: notice.idempotencyKey,
      kind: 'handoff',
      title: 'T',
      body: 'B',
      to: ['agent:pruefer'],
      mode: 'addressed',
      expectsResponse: false,
      references: []
    })
  })

  it('meldet ein abgelehntes Schreiben als false', async () => {
    const { port, create } = setup()
    create.mockResolvedValueOnce({ reason: 'invalid-fields' } as never)
    expect(await port.deliver(ROOT, { agent: 'agent:pruefer', title: 'T', body: 'B', idempotencyKey: 'k' })).toBe(false)
  })
})
