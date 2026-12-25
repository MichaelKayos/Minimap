import { expect, it } from 'vitest'
import { continuable, inOrder, rowOf, visible, type ShownSession } from '@src/shared/remote/rows'
import type { RemoteView } from '@src/shared/remote'
import type { Session } from '@src/shared/session'
import { sid } from '@tests/fakes/session-id'

const session = (part: Partial<Session> = {}): Session => ({
  id: sid('0123456789'),
  cwd: '/geheim',
  archived: false,
  lastActivity: 1_000,
  status: 'free',
  ...part
})
const shown = (part?: Partial<Session>, open = true): ShownSession => ({
  environment: { name: 'Laden' },
  open,
  session: session(part)
})

it('zeigt laufende Sessions und nichts, was archiviert, beendet oder ohne Ort ist', () => {
  expect(visible(session())).toBe(true)
  const hidden: Partial<Session>[] = [
    { archived: true },
    { status: 'ended' },
    { location: 'nowhere' },
    { worktreeRemoved: true },
    { status: undefined }
  ]
  for (const part of hidden) expect(visible(session(part))).toBe(false)
})

it('nennt den Anbieter als Kennung, das Alter als Dauer und keinen Pfad', () => {
  const row = rowOf('r', shown({ lastMessage: 'x'.repeat(99) + '😀' }), 61_000)
  expect(row).toMatchObject({ provider: 'claude', quietMs: 60_000, title: 'x'.repeat(99) })
  expect(JSON.stringify(row)).not.toContain('geheim')
  expect(rowOf('r', shown({ providerId: 'codex', title: 'Eins\nZwei' }), 0)).toMatchObject({
    provider: 'codex',
    title: 'Eins',
    quietMs: 0
  })
  expect(rowOf('r', shown(), 0).title).toBe('01234567')
})

it('stellt voran, was wartet, darin die jüngste Aktivität', () => {
  const rows = [
    shown({ title: 'alt' }),
    shown({ title: 'neu', lastActivity: 2_000 }),
    shown({ title: 'wartet', status: 'needs-you' })
  ]
  expect(inOrder(rows).map((row) => row.session.title)).toEqual(['wartet', 'neu', 'alt'])
})

it('lässt nur fremde Sessions offener Projekte fortsetzen', () => {
  const view: RemoteView = { sequence: 0, status: 'free', writable: false, turns: [] }
  expect(continuable(shown(), view)).toBe(true)
  expect(continuable(shown({}, false), view)).toBe(false)
  expect(continuable(shown({ kind: 'native' }), view)).toBe(false)
  expect(continuable(shown(), { ...view, closed: true })).toBe(false)
})
