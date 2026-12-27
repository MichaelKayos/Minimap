import { jsonInbox } from '@src/main/adapters/app-data/inbox-profile'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { absolutePath } from '@src/shared/brands'
import { fakeAppData } from '@tests/fakes/app-data'
import { createDeferrals, readInboxDeferrals } from '@src/main/agent-inbox/deferrals'
import { createInboxSearch } from '@src/main/agent-inbox/search'
import { defaultDeliverySettings, type Delivery } from '@src/shared/agent-inbox/delivery'
import { inboxAttention } from '@src/shared/agent-inbox/questions'
import { message, snapshot, uid } from './delivery-fixture'

const root = absolutePath('/test')
const question = message(1, {
  from: 'agent:tester',
  to: ['human:owner'],
  kind: 'decision_request',
  question: { reason: 'Eigene Begründung', options: ['Fertig'] },
  body: 'Prüfung der Wiederaufnahme',
  references: [{ kind: 'ticket', path: '.scratch/planung/issues/12-test.md' }],
  context: { artifacts: ['build/ergebnis.txt'] }
})
const input = snapshot([question])
const action = { threadId: question.threadId, messageId: question.id }

function stored() {
  const values: Record<string, unknown> = {}
  return {
    ...fakeAppData(),
    read: () => ({ ok: true, value: values }) as const,
    setKey: (_file: string, key: string, value: unknown) => {
      values[key] = value
      return { ok: true } as const
    }
  }
}

afterEach(() => vi.useRealTimers())
describe('Wiedervorlage ohne Modellaufruf', () => {
  it('berücksichtigt Änderung und Neustart und meldet jede Fälligkeit einmal je Fenster', () => {
    vi.useFakeTimers()
    const data = stored()
    const first = createDeferrals(jsonInbox(data))
    const due = Date.now() + 1000
    expect(first.change(root, input, { ...action, until: due })).toBe(true)
    first.change(root, input, { ...action, until: due + 500 })
    expect(readInboxDeferrals(jsonInbox(data), root, Date.now())).toEqual({ [question.id]: due + 500 })
    first.dispose()
    const second = createDeferrals(jsonInbox(data))
    const left = vi.fn(),
      right = vi.fn()
    const a = second.watch(root, left),
      b = second.watch(root, right)
    expect(inboxAttention(input, undefined, a.read().entries)).toHaveLength(0)
    vi.advanceTimersByTime(1499)
    expect(left).not.toHaveBeenCalled()
    vi.advanceTimersByTime(501)
    expect(left).toHaveBeenCalledOnce()
    expect(right).toHaveBeenCalledOnce()
    expect(inboxAttention(input, undefined, a.read().entries)).toHaveLength(1)
    a.dispose()
    b.dispose()
    second.dispose()
  })
  it('nimmt eine Vertagung zurück und entfernt eine anderweitig beantwortete Frage', () => {
    vi.useFakeTimers()
    const reminders = createDeferrals(jsonInbox(stored()))
    const watcher = reminders.watch(root, vi.fn())
    const until = Date.now() + 60000
    reminders.change(root, input, { ...action, until })
    expect(reminders.change(root, input, { ...action, until: null })).toBe(true)
    expect(watcher.read().entries).toEqual({})
    reminders.change(root, input, { ...action, until })
    const done = snapshot([
      question,
      message(2, { replyTo: question.id, correlationId: question.id, to: ['agent:tester'], kind: 'decision' })
    ])
    reminders.reconcile(root, done)
    expect(watcher.read().entries).toEqual({})
    expect(reminders.change(root, done, { ...action, until })).toBe(false)
    vi.advanceTimersByTime(61000)
    expect(inboxAttention(done, undefined, watcher.read().entries)).toEqual([])
    watcher.dispose()
    reminders.dispose()
  })
  it('vertagt eine gescheiterte Zustellung bis zur Frist und vergisst sie, sobald sie niemanden mehr braucht', () => {
    vi.useFakeTimers()
    const data = stored()
    const reminders = createDeferrals(jsonInbox(data))
    const watcher = reminders.watch(root, vi.fn())
    const row = {
      id: uid(70),
      ...action,
      recipient: 'tester',
      status: 'failed',
      attempt: 1,
      updatedAt: 1
    } satisfies Delivery
    const state = (status: Delivery['status'], journalAvailable = true) => ({
      deliveries: [{ ...row, status }],
      settings: defaultDeliverySettings,
      pausedThreads: [],
      journalAvailable
    })
    const command = { ...action, deliveryId: row.id, until: Date.now() + 60000 }
    const kinds = () => inboxAttention(input, state('failed'), watcher.read().entries).map((item) => item.kind)
    expect(reminders.change(root, input, command)).toBe(false)
    expect(reminders.change(root, input, command, state('failed'))).toBe(true)
    expect(kinds()).toEqual(['decision_request'])
    // Ohne lesbares Journal bleibt die Frist, auch über einen Neustart.
    reminders.reconcile(root, input)
    reminders.reconcile(root, input, { ...state('failed', false), deliveries: [] })
    expect(readInboxDeferrals(jsonInbox(data), root, Date.now())).toEqual({ [row.id]: command.until })
    vi.advanceTimersByTime(60001)
    expect(kinds()).toContain('failed')
    reminders.change(root, input, { ...command, until: Date.now() + 60000 }, state('failed'))
    reminders.reconcile(root, input, state('completed'))
    expect(watcher.read().entries).toEqual({})
    watcher.dispose()
    reminders.dispose()
  })
})

describe('Suchprojektion', () => {
  it('kombiniert Text und strukturierte Felder einschließlich Archiv, Referenzen und Artefakten', async () => {
    const search = createInboxSearch()
    const data = snapshot([question, message(2, { body: 'from:tester' })])
    data.threads[0]!.lifecycle = 'archived'
    for (const query of [
      'from:tester',
      'to:owner',
      'agent:tester prüfung',
      'ticket:planung/12',
      'has:artifact',
      'is:archived type:decision_request',
      'before:2026-12-12 wiederaufnahme',
      'begründung',
      'ergebnis.txt'
    ]) {
      const hits = await search(data, query, [])
      expect(hits[0], query).toMatchObject(action)
    }
    expect(await search(data, 'from:tester', [])).toHaveLength(1)
    expect(await search(data, 'einsatzprotokoll', [])).toEqual([])
    expect(await search(data, 'before:2026-12-10', [])).toEqual([])
  })
  it('gibt zwischen 10.000 Projektionen die Ereignisschleife frei', async () => {
    const search = createInboxSearch()
    const data = snapshot([question])
    data.threads[0]!.messages = Array.from({ length: 10000 }, (_, i) => message(i + 1, { body: 'Datensatz ' + i }))
    let yielded = false
    setImmediate(() => {
      yielded = true
    })
    const start = performance.now()
    const hits = await search(data, 'Datensatz 9999', [])
    expect(yielded).toBe(true)
    expect(hits).toHaveLength(1)
    expect(hits[0]?.messageId).toBe(uid(10000))
    expect(performance.now() - start).toBeLessThan(10000)
  })
})
