import { describe, expect, it, vi } from 'vitest'
import { DeliveryInput } from '@src/main/agent-inbox/delivery-input'
import { DeliveryJournal, type DeliveryRecord } from '@src/main/agent-inbox/delivery-journal'
import type { InboxMessage } from '@src/shared/agent-inbox/model'
import { sid } from '@tests/fakes/session-id'
import { fixtureRuntime, message, snapshot, uid } from './delivery-fixture'

async function publishedDelegation(status: 'uncertain' | 'completed') {
  const lines: string[] = []
  const append = vi.fn(async (line: string) => {
    lines.push(line)
    return { ok: true } as const
  })
  const load = () => {
    const journal = new DeliveryJournal({ lines, append, close: async () => {} }, () => {})
    expect(journal.recover()).toBe(true)
    return journal
  }
  const journal = load()
  const { uuid, now } = fixtureRuntime()
  const original = message(1)
  await new DeliveryInput(snapshot([original])).reconcile(journal, uuid, now())
  const [reservation] = journal.deliveries.values()
  if (!reservation) throw new Error('Zustellung fehlt.')
  const sessionId = sid(uid(10))
  const parent: DeliveryRecord = { ...reservation, sessionId, status, attempt: 1 }
  await journal.append({ deliveries: [parent] })
  append.mockClear()
  const delegation = message(2, {
    id: parent.responseId,
    sessionId,
    replyTo: original.id,
    correlationId: original.correlationId,
    from: 'agent:architekt',
    to: ['agent:tester'],
    kind: 'assignment',
    isNew: false
  })
  const restart = async (entries: InboxMessage[], activeJournal = journal) => {
    await new DeliveryInput(snapshot([{ ...original, isNew: false }, ...entries])).reconcile(activeJournal, uuid, now())
  }
  return { journal, append, delegation, restart, load }
}

describe('Wiederanlauf mit einer bereits veröffentlichten Weitergabe', () => {
  it.each(['uncertain', 'completed'] as const)(
    'stellt nur die bekannte Weitergabe aus einem Lauf mit Zustand %s genau einmal zu',
    async (status) => {
      const { journal, append, delegation, restart } = await publishedDelegation(status)
      const historical = { ...delegation, id: uid(20) }
      await restart([delegation, historical])
      expect(append).toHaveBeenCalledOnce()
      expect([...journal.deliveries.values()]).toEqual([
        expect.objectContaining({ status: 'completed', recipient: 'architekt' }),
        expect.objectContaining({ status: 'queued', recipient: 'tester', messageId: delegation.id, delegated: true })
      ])
      await restart([delegation, historical])
      expect(append).toHaveBeenCalledOnce()
    }
  )

  it.each([false, true])('merkt eine archivierte Weitergabe nach Neustart nicht vor (isNew: %s)', async (isNew) => {
    const { delegation, restart, load } = await publishedDelegation('completed')
    await restart([{ ...delegation, archivedHistory: true }])
    const reopened = load()
    await restart([{ ...delegation, isNew }], reopened)
    expect([...reopened.deliveries.values()]).toEqual([
      expect.objectContaining({ status: 'completed', recipient: 'architekt' })
    ])
  })

  it('ignoriert eine historische Weitergabe mit einer anderen Session-ID', async () => {
    const { journal, append, delegation, restart } = await publishedDelegation('uncertain')
    await restart([{ ...delegation, sessionId: sid(uid(21)) }])
    expect(append).not.toHaveBeenCalled()
    expect([...journal.deliveries.values()]).toEqual([
      expect.objectContaining({ status: 'uncertain', recipient: 'architekt' })
    ])
  })
})
