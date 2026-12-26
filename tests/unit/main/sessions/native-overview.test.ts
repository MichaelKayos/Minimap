import { expect, it, vi } from 'vitest'
import { parse } from 'valibot'
import { absolutePath } from '@src/shared/brands'
import { conversation } from '@src/shared/contract/native'
import { applyNativeEvent, nativeEvent } from '@src/shared/sessions/native-session'
import { nativeOverview } from '@src/main/sessions/native-overview'
import type { NativeReply } from '@src/main/ports/native-agent-provider'
import type { NativeEntry } from '@src/main/sessions/native-store'

const root = absolutePath('/test')
function entry(parts: string[], sessionId = 'b26ed63f-8ae6-4daa-9320-9e234eacb754', accountId = 'konto'): NativeEntry {
  const events = parts.map((text, index) => ({
    kind: 'text-delta',
    text,
    sequence: index + 1,
    sessionId,
    runId: 'eins'
  }))
  const done = { kind: 'completed', sequence: events.length + 1, sessionId, runId: 'eins' }
  return {
    kind: 'native',
    cwd: root,
    environment: root,
    conversation: parse(conversation, {
      snapshot: {
        sessionId,
        phase: 'free',
        providerId: 'test',
        accountId,
        threadId: 'thread',
        sequence: done.sequence,
        lastRun: null
      },
      history: [{ commandId: 'eins', prompt: 'Frage', events: [...events, done] }]
    })
  }
}

it.each([
  { parts: [], expected: [] },
  { parts: ['Erste ', 'Antwort'], expected: ['Erste Antwort'] },
  { parts: ['Alt', 'x'.repeat(800), 'Ende'], expected: ['x'.repeat(796) + 'Ende'] }
])('zeigt nur die letzten 800 Textzeichen eines abgeschlossenen Auftrags ($#)', ({ parts, expected }) => {
  const row = entry(parts)
  const overview = nativeOverview(
    () => ({ value: [row] }),
    () => ({ value: true })
  )
  expect(overview.list(root).sessions[0]?.recentMessages).toEqual(expected)
})

it('ordnet nach letzter Aktivität und behält die Kontonummern bei geänderter Reihenfolge', () => {
  const first = entry(['älter'])
  const second = entry(['neuer'], '93b82a86-6358-44da-a5d3-f189b3a68a45', 'zweites')
  second.lastActivity = 2
  const overview = nativeOverview(
    () => ({ value: [first, second] }),
    () => ({ value: true })
  )
  const accounts = () => overview.list(root).sessions.map((row) => row.accountNumber)
  expect(accounts()).toEqual([2, 1])
  first.lastActivity = 3
  expect(accounts()).toEqual([1, 2])
})

it('nennt die arbeitenden Chats einer Instanz aus allen Umgebungen, ruhende nicht (mehrere-konten/07)', () => {
  const idle = entry(['fertig'])
  const working = entry([], '93b82a86-6358-44da-a5d3-f189b3a68a45')
  working.environment = absolutePath('/anders')
  const { snapshot } = working.conversation
  working.conversation.snapshot = { ...snapshot, phase: 'active' } as typeof snapshot
  let read: NativeReply<NativeEntry[]> = { value: [idle, working] }
  const overview = nativeOverview(
    () => read,
    () => ({ value: true })
  )
  expect(overview.active('test')).toEqual([snapshot.sessionId])
  expect(overview.active('anderer')).toEqual([])
  read = { reason: 'storage' }
  expect(overview.active('test')).toBeUndefined()
})

it('unterscheidet fehlende Daten, leere Ordner und verweigerte Titeländerungen', () => {
  const row = entry(['Beispiel'])
  row.title = 'Vorher'
  const overview = nativeOverview(
    () => ({ value: [row] }),
    () => ({ reason: 'storage' })
  )
  const listener = vi.fn()
  const subscription = overview.follow(root, listener)
  expect(overview.rename(root, row.conversation.snapshot.sessionId, 'Nachher')).toEqual({ reason: 'storage' })
  expect(overview.list(root).sessions[0]?.title).toBe('Vorher')
  expect(overview.list(absolutePath('/anders'))).toEqual({ revision: 0, sessions: [] })
  subscription.dispose()
  overview.changed(root)
  expect(listener).not.toHaveBeenCalled()
  expect(
    nativeOverview(
      () => ({ reason: 'storage' }),
      () => ({ value: true })
    ).list(root)
  ).toMatchObject({ unavailable: true, reason: 'storage' })
})

it('meldet das Archiv aus dem Register, nur solange die Session beendet ist', () => {
  const row = entry(['Beispiel'])
  const overview = nativeOverview(
    () => ({ value: [row] }),
    () => ({ value: true })
  )
  const archived = () => overview.list(root).sessions[0]?.archived
  expect(archived()).toBe(false)
  row.archived = true
  expect(archived()).toBe(false)
  row.conversation.snapshot = { ...row.conversation.snapshot, phase: 'ended' } as typeof row.conversation.snapshot
  expect(archived()).toBe(true)
})

it('hält das Konto einen Start an, braucht die Session dich, mit dem Grund (mehrere-konten/04)', async () => {
  const row = entry([])
  const overview = nativeOverview(
    () => ({ value: [row] }),
    () => ({ value: true })
  )
  const changed = vi.fn()
  overview.onChanged(changed)
  const start = vi.fn(async (): Promise<NativeReply<true>> => ({ reason: 'account-duplicate' }))
  const item = overview.tracked({
    entry: row,
    start,
    resume: async (): Promise<NativeReply<true>> => ({ value: true })
  })
  const shown = () => overview.list(root).sessions[0]
  expect(await item.start()).toEqual({ reason: 'account-duplicate' })
  expect(shown()).toMatchObject({ status: 'needs-you', waitingFor: 'account-duplicate' })
  start.mockResolvedValue({ reason: 'busy' })
  await item.start()
  expect(shown()).toMatchObject({ status: 'needs-you', waitingFor: 'account-duplicate' })
  expect(changed).toHaveBeenCalledOnce()
  await item.resume()
  expect(shown()?.status).toBe('free')
  expect(shown()).not.toHaveProperty('waitingFor')
})

it('braucht dich nach einem Turn am Limit, bis du weitermachst oder das Konto anders angemeldet ist (mehrere-konten/10)', () => {
  const row = entry([])
  const { sessionId } = row.conversation.snapshot
  const config = { model: 'demo', profile: 'read-only', effort: null, cwd: root }
  const apply = (event: object) => {
    const sequence = row.conversation.snapshot.sequence + 1
    const next = applyNativeEvent(row.conversation.snapshot, parse(nativeEvent, { ...event, sessionId, sequence }))
    if ('reason' in next) throw new Error(next.reason)
    row.conversation.snapshot = next
  }
  const limited = (runId: string, until?: number) => {
    apply({ kind: 'started', runId, config })
    expect(shown()).toMatchObject({ status: 'running' })
    apply({ kind: 'failed', runId, reason: 'rate-limited', reusable: true, ...(until && { until }) })
  }
  const overview = nativeOverview(
    () => ({ value: [row] }),
    () => ({ value: true })
  )
  const changed = vi.fn()
  overview.onChanged(changed)
  const shown = () => overview.list(root).sessions[0]
  limited('zwei', 5000)
  expect(shown()).toMatchObject({ status: 'needs-you', waitingFor: 'rate-limited', limitUntil: 5000 })
  limited('drei')
  expect(shown()).toMatchObject({ status: 'needs-you', waitingFor: 'rate-limited' })
  expect(shown()?.limitUntil).toBeUndefined()
  overview.loginChanged('anderes')
  expect(shown()?.status).toBe('needs-you')
  overview.loginChanged('test')
  overview.loginChanged('test')
  expect(shown()?.status).toBe('free')
  expect(changed).toHaveBeenCalledOnce()
})

// Der Lauf schreibt vielleicht noch: Autopilot, Worktrees und Konten halten die Session darum weiter für belegt.
it('nennt nach einem Lauf mit unklarem Ausgang weder Status noch Ort', () => {
  const row = entry(['Antwort'])
  const { sessionId } = row.conversation.snapshot
  const config = { model: 'm', effort: null, profile: 'read-only' as const, cwd: root }
  const lastRun = { runId: 'eins', config, result: { kind: 'unknown' } }
  row.conversation = parse(conversation, {
    ...row.conversation,
    snapshot: { ...row.conversation.snapshot, phase: 'ended', lastRun }
  })
  const overview = nativeOverview(
    () => ({ value: [row] }),
    () => ({ value: true })
  )
  const [shown] = overview.list(root).sessions
  expect(shown?.id).toBe(sessionId)
  expect([shown?.status, shown?.location]).toEqual([undefined, undefined])
})
