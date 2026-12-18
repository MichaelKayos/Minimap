import { expect, it, vi } from 'vitest'
import { parse } from 'valibot'
import { absolutePath } from '@src/shared/brands'
import { conversation } from '@src/shared/contract/native'
import { nativeOverview } from '@src/main/sessions/native-overview'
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
