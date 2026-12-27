// Übergabe über die Agent Inbox im Hauptprozess (agent-driven-interactions/21, Q29, Q36): Vorschau mit Ziel, Fassung,
// Rechten und offenen Zustellungen; Abbrechen (keine Bestätigung) ändert nichts. Die Bestätigung ordnet erst neu zu
// und stellt danach die Nachricht `handoff` über die Inbox zu. Ohne Inbox ist beides `unavailable`.
import * as v from 'valibot'
import { describe, expect, it, vi } from 'vitest'
import { completeHandoff } from '@src/main/agent-inbox/handoff'
import { createInteractionHandover } from '@src/main/interaction-frame'
import { createStoredController } from '@src/main/interaction-mcp'
import type { HandoverInbox, HandoverNotice } from '@src/main/ports/handover-inbox'
import { inboxIdSchema } from '@src/shared/agent-inbox/model'
import { messagesFor } from '@src/shared/i18n'
import { eventIdFrom, interactionIdFrom } from '@src/shared/interactions/ids'
import type { HandoverRecipient, ReleasedGrant } from '@src/shared/interactions/handover-preview'
import { interactionRequestSchema } from '@src/shared/interactions/mcp'
import { memoryInteractionStore } from '../../../fakes/interaction-store'
import { sessionA, sessionB } from '../interaction-mcp/harness'

const T0 = Date.parse('2026-12-20T10:00:00Z')
const ENV = '/projekt'
const I1 = interactionIdFrom('i1')!
const caller = { environmentId: ENV, principal: 'claude', sessionId: sessionA, runId: 'run-1' }
const reviewer: HandoverRecipient = { agent: 'agent:pruefer', name: 'Prüfer', principal: 'claude', sessionId: sessionB }
const self: HandoverRecipient = {
  agent: 'agent:schreiber',
  name: 'Schreiber',
  principal: 'claude',
  sessionId: sessionA
}
const content = {
  type: 'choice',
  question: 'Welches Layout?',
  options: [
    { id: 'side', label: 'Seitenleiste' },
    { id: 'top', label: 'Kopfleiste' }
  ]
}
const answer = { eventId: 'klick-1', version: 1, kind: 'answer', payload: { optionId: 'top' } }

function fakeInbox(recipients: HandoverRecipient[] = [self, reviewer], delivered = true) {
  const notices: HandoverNotice[] = []
  const inbox: HandoverInbox = {
    recipients: vi.fn(() => Promise.resolve(recipients)),
    deliver: vi.fn((_environment, notice: HandoverNotice) => {
      notices.push(notice)
      return Promise.resolve(delivered)
    })
  }
  return { inbox, notices }
}

async function setup(inbox: HandoverInbox | undefined, released: ReleasedGrant[] = []) {
  let events = 0
  const memory = memoryInteractionStore(() => T0)
  const controller = createStoredController(
    { now: () => T0, newId: () => I1, newEventId: () => eventIdFrom(`x${++events}`)! },
    memory.restart()
  )
  await controller.call(
    caller,
    v.parse(interactionRequestSchema, { tool: 'create_interaction', input: { requestKey: 'k1', content } }),
    new AbortController().signal
  )
  const release = vi.fn()
  const handover = createInteractionHandover({
    controller,
    inbox: () => inbox,
    released: () => Promise.resolve(released),
    release,
    words: () => ({
      notice: messagesFor('de').interactions.handover.notice,
      headings: messagesFor('de').agentMessages.handoffHeadings
    })
  })
  const current = () => controller.book().interactions[I1]!
  return { controller, handover, current, release, memory }
}

describe('Empfänger', () => {
  it('nennt die Agenten der Inbox ohne den jetzigen Besitzer', async () => {
    const { handover, current } = await setup(fakeInbox().inbox)
    expect(await handover.recipients(current())).toEqual([reviewer])
  })

  it('ist ohne Inbox nicht verfügbar', async () => {
    const { handover, current } = await setup(undefined)
    expect(await handover.recipients(current())).toEqual({ reason: 'unavailable' })
    expect(await handover.preview(current(), reviewer.agent)).toEqual({ reason: 'unavailable' })
  })
})

describe('Vorschau und Abbruch', () => {
  it('nennt Ziel, Fassung, Rechte und offene Zustellungen und ändert nichts', async () => {
    const { controller, handover, current, memory } = await setup(fakeInbox().inbox)
    controller.submit(I1, answer)
    const before = structuredClone(current())
    const pending = structuredClone(memory.store.pending(ENV))
    const preview = await handover.preview(current(), reviewer.agent)
    expect(preview).toMatchObject({
      recipient: reviewer,
      version: 1,
      revision: before.revision,
      rights: ['read', 'receive', 'revise', 'close'],
      outstanding: [{ sequence: 1, eventId: 'klick-1', kind: 'answer' }],
      carry: true
    })
    // Abbrechen heißt: keine Bestätigung. Seite, Besitzer und Zustellauftrag bleiben, wie sie waren.
    expect(current()).toEqual(before)
    expect(memory.store.pending(ENV)).toEqual(pending)
  })

  it('kennt nur Empfänger der Inbox; einen erfundenen lehnt sie ab', async () => {
    const { handover, current } = await setup(fakeInbox().inbox)
    expect(await handover.preview(current(), 'agent:fremd')).toEqual({ reason: 'invalid_input', path: '/agent' })
  })

  it('nennt Freigaben, die mit der Übergabe enden', async () => {
    const { handover, current } = await setup(fakeInbox().inbox, ['live'])
    expect(await handover.preview(current(), reviewer.agent)).toMatchObject({ released: ['live'] })
  })
})

describe('Bestätigung', () => {
  it('ordnet neu zu, beendet Freigaben und stellt danach die Nachricht handoff zu', async () => {
    const { inbox, notices } = fakeInbox()
    const { handover, current, release } = await setup(inbox)
    const revision = current().revision
    const done = await handover.confirm(current(), { agent: reviewer.agent, carry: false, expected: revision })
    expect(done).toEqual({ recipient: reviewer, notice: 'sent' })
    expect(current().owner).toMatchObject({ principal: 'claude', sessionId: sessionB })
    expect(release).toHaveBeenCalledWith(expect.objectContaining({ id: I1 }))
    expect(notices).toHaveLength(1)
    const [notice] = notices
    expect(notice).toMatchObject({ agent: 'agent:pruefer', title: 'Entscheidung übergeben: Welches Layout?' })
    expect(v.is(inboxIdSchema, notice!.idempotencyKey)).toBe(true)
    expect(completeHandoff({ body: notice!.body, replyTo: null, references: [] })).toBe(true)
    expect(notice!.body).toContain(`interactionId ${I1}`)
  })

  it('verlangt bei offener Zustellung die Mitnahme und ändert ohne sie nichts', async () => {
    const { inbox, notices } = fakeInbox()
    const { controller, handover, current } = await setup(inbox)
    controller.submit(I1, answer)
    const before = structuredClone(current())
    const refused = await handover.confirm(current(), {
      agent: reviewer.agent,
      carry: false,
      expected: before.revision
    })
    expect(refused).toEqual({ reason: 'conflict', path: '/carry' })
    expect(current()).toEqual(before)
    expect(notices).toEqual([])
  })

  it('gilt nur für die Revision der Vorschau', async () => {
    const { inbox, notices } = fakeInbox()
    const { handover, current } = await setup(inbox)
    const stale = current().revision - 1
    expect(await handover.confirm(current(), { agent: reviewer.agent, carry: true, expected: stale })).toEqual({
      reason: 'conflict',
      path: '/expected'
    })
    expect(current().owner.sessionId).toBe(sessionA)
    expect(notices).toEqual([])
  })

  it('meldet eine nicht zugestellte Nachricht als Wort, die Übergabe bleibt', async () => {
    const { handover, current } = await setup(fakeInbox([reviewer], false).inbox)
    const done = await handover.confirm(current(), {
      agent: reviewer.agent,
      carry: false,
      expected: current().revision
    })
    expect(done).toEqual({ recipient: reviewer, notice: 'failed' })
    expect(current().owner.sessionId).toBe(sessionB)
  })

  it('gibt derselben Übergabe denselben Schlüssel, einer späteren einen anderen', async () => {
    const { inbox, notices } = fakeInbox([self, reviewer])
    const { handover, current } = await setup(inbox)
    await handover.confirm(current(), { agent: reviewer.agent, carry: false, expected: current().revision })
    await handover.confirm(current(), { agent: self.agent, carry: false, expected: current().revision })
    expect(new Set(notices.map((notice) => notice.idempotencyKey)).size).toBe(2)
  })
})
