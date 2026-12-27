import { describe, expect, it } from 'vitest'
import { bundledMessage, inboxBundling, planBundle, type BundleItem } from '@src/main/agent-inbox/delivery-bundles'
import type { DeliveryRecord } from '@src/main/agent-inbox/delivery-journal'
import type { InboxMessage } from '@src/shared/agent-inbox/model'
import { message, snapshot, uid } from './delivery-fixture'

const profile = { allowedTargets: ['human:owner', 'agent:tester'], activation: 'addressed' as const }

function items(entries: { at?: number | undefined; patch?: Partial<InboxMessage>; row?: Partial<DeliveryRecord> }[]) {
  const messages = entries.map(({ patch }, index) => message(index + 1, patch))
  const { threads } = snapshot(messages)
  return entries.map(({ at, row }, index): BundleItem => {
    const source = messages[index]!
    return {
      message: source,
      thread: threads.find(({ id }) => id === source.threadId)!,
      row: {
        id: uid(500 + index),
        threadId: source.threadId,
        messageId: source.id,
        correlationId: source.correlationId,
        recipient: 'architekt',
        status: 'queued',
        attempt: 0,
        updatedAt: 0,
        checkout: null,
        history: [],
        delegated: false,
        round: false,
        approved: false,
        fingerprint: source.fingerprint,
        receivedAt: at,
        ...row
      } as DeliveryRecord
    }
  })
}
function plan(all: BundleItem[], now: number, given: Parameters<typeof planBundle>[2] = profile) {
  const result = planBundle(all[0]!, all.slice(1), given, inboxBundling, now)
  return 'at' in result ? { at: result.at } : { messages: result.items.map((item) => item.message.id) }
}
const urgent = { question: { priority: 'urgent' } } as Partial<InboxMessage>

describe('Bündel je Gespräch und Empfänger', () => {
  it('wartet 20 Sekunden Ruhe nach der jüngsten Nachricht', () => {
    const all = items([{ at: 1_000 }, { at: 11_000 }])
    expect(plan(all, 30_999)).toEqual({ at: 31_000 })
    expect(plan(all, 31_000)).toEqual({ messages: [uid(1), uid(2)] })
  })

  it('startet spätestens 60 Sekunden nach der ältesten Nachricht', () => {
    const all = items([{ at: 1_000 }, { at: 55_000 }])
    expect(plan(all, 60_999)).toEqual({ at: 61_000 })
    expect(plan(all, 61_000)).toHaveProperty('messages.length', 2)
  })

  it('startet ab 20 Nachrichten sofort', () => {
    const many = (count: number) => items(Array.from({ length: count }, () => ({ at: 1_000 })))
    expect(plan(many(19), 1_000)).toEqual({ at: 21_000 })
    expect(plan(many(20), 1_000)).toHaveProperty('messages.length', 20)
  })

  it.each([
    ['Dringendes', { patch: urgent }],
    ['eine dringende Nachricht des Menschen', { patch: { priority: 'urgent' as const } }],
    ['eine Freigabe', { row: { approved: true } }],
    ['ein erneuter Versuch', { row: { attempt: 1 } }],
    ['eine Zeile ohne Zeitpunkt aus einem älteren Journal', { at: undefined }]
  ])('wartet nicht, sobald %s dabei ist', (_name, second) => {
    expect(plan(items([{ at: 1_000 }, { at: 1_000, ...second }]), 1_000)).toHaveProperty('messages.length', 2)
  })

  it('trennt Gespräche, Empfänger und Branches', () => {
    const all = items([
      { at: 0 },
      { at: 0, patch: { threadId: uid(901) } },
      { at: 0, row: { recipient: 'tester' } },
      { at: 0, row: { checkout: 'anderer' } }
    ])
    expect(plan(all, 20_000)).toEqual({ messages: [uid(1)] })
  })

  const tester = { from: 'agent:tester' }
  const pruefer = { from: 'agent:pruefer' }
  it('nimmt fremde Absender nur auf, wenn der Agent allen antworten darf, auch dem der führenden Nachricht', () => {
    const all = items([{ at: 0 }, { at: 0, patch: tester }, { at: 0, patch: pruefer }])
    expect(plan(all, 20_000)).toEqual({ messages: [uid(1), uid(2)] })
    const [first, second, third] = all
    expect(plan([third!, first!, second!], 20_000)).toEqual({ messages: [uid(3)] })
  })

  it('bündelt mit gemeinsamem Anspruch nur Nachrichten desselben Absenders', () => {
    const managed = { inboxId: uid(700), revision: 1, profileHash: 'p', origin: 'verified' as const }
    const row = { managed }
    const all = items([
      { at: 0, row },
      { at: 0, row, patch: tester },
      { at: 0, row }
    ])
    expect(plan(all, 20_000)).toEqual({ messages: [uid(1), uid(3)] })
  })

  it('bündelt bei manueller Aktivierung nur Freigegebenes', () => {
    const all = items([{ at: 0, row: { approved: true } }, { at: 0 }])
    expect(plan(all, 20_000, { ...profile, activation: 'manual' })).toEqual({ messages: [uid(1)] })
  })

  it('lässt eine niedrige Priorität wie jede andere warten', () => {
    const all = items([{ at: 1_000, patch: { priority: 'low' } }])
    expect(plan(all, 20_999)).toEqual({ at: 21_000 })
  })

  it('startet Antworten des Menschen einzeln und sofort', () => {
    const all = items([{ at: 1_000, patch: { expectsResponse: false } }, { at: 1_000 }])
    expect(plan(all, 1_000)).toEqual({ messages: [uid(1)] })
  })

  it('lässt für den nächsten Turn, was ungekürzt nicht mehr passt, und nimmt Dringendes zuerst', () => {
    const body = 'x'.repeat(9_000)
    const all = items([{ patch: { body } }, { patch: { body } }, { patch: { body, ...urgent } }])
    expect(plan(all, 0)).toEqual({ messages: [uid(1), uid(3)] })
  })

  it('zeigt dem Agenten jede Nachricht mit Absender und alle Verweise einmal', () => {
    const first = message(1, { body: 'Erstens', from: 'agent:tester' })
    const second = message(2, { body: 'Zweitens' })
    const text = bundledMessage([first, second])
    expect(text).toMatchObject({ id: second.id, correlationId: second.correlationId })
    expect(text.body).toBe('1/2 · agent:tester · question\nErstens\n\n2/2 · human:owner · question\nZweitens')
    expect(bundledMessage([first])).toBe(first)
  })

  it('nennt die Priorität an ihrer Nachricht, nicht am ganzen Auftrag', () => {
    const text = bundledMessage([message(1, { body: 'Erstens' }), message(2, { body: 'Zweitens', priority: 'urgent' })])
    expect(text.body).toContain('Zweitens\n{"priority":"urgent"}')
    expect(text.priority).toBeUndefined()
  })
})
