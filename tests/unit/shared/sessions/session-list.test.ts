import { absolutePath, type SessionId } from '@src/shared/brands'
import type { ListedDetails } from '@src/shared/sessions/listed-activity'
import { describe, expect, it } from 'vitest'
import {
  isArchived,
  overviewFrom,
  sessionsInside,
  sortByStart,
  subagentsWithStatus,
  summaryAcrossIds
} from '@src/shared/sessions/session-list'
import { sid, sids } from '@tests/fakes/session-id'

const listed = (
  sessionId: SessionId,
  cwd: string,
  extra: { createdAt?: number; lastModified?: number; archived?: boolean } = {}
) => ({ sessionId, cwd: absolutePath(cwd), summary: sessionId, lastModified: 0, ...extra })

describe('sessionsInside', () => {
  const all = [
    listed(sid('a'), '/p'),
    listed(sid('b'), '/p/sub'),
    listed(sid('c'), '/anders'),
    listed(sid('d'), 'C:\\Projekt')
  ]

  it('nimmt die Sessions im Ordner und darunter, nach der Plattform', () => {
    expect(sessionsInside('/p', all, [], 'posix').map((info) => info.sessionId)).toEqual(['a', 'b'])
    expect(sessionsInside('c:\\projekt', all, [], 'win32').map((info) => info.sessionId)).toEqual(['d'])
    expect(sessionsInside('c:\\projekt', all, [], 'posix')).toEqual([])
  })

  it('nimmt laufende im Hintergrund ohne Transkript dazu, mit Startzeit und vergebenem Namen', () => {
    const p = absolutePath('/p')
    const background: [SessionId, ListedDetails][] = [
      [sid('a'), { cwd: p, runningSince: 5 }],
      [sid('neu'), { cwd: p, runningSince: 7, name: 'Bauen' }],
      [sid('ohne-zeit'), { cwd: p }],
      [sid('ohne-ordner'), { runningSince: 3 }],
      [sid('fremd'), { cwd: absolutePath('/anders'), runningSince: 9 }]
    ]
    expect(sessionsInside('/p', all, background, 'posix')).toEqual([
      all[0],
      all[1],
      { sessionId: 'neu', cwd: '/p', summary: 'Bauen', createdAt: 7, lastModified: 7 }
    ])
  })
})

describe('isArchived', () => {
  it('genügt eine der beiden Quellen', () => {
    const desktop = { isArchived: (id: string) => id === 'd' }
    expect(isArchived({ sessionId: sid('a'), archived: true }, desktop)).toBe(true)
    expect(isArchived({ sessionId: sid('d'), archived: false }, desktop)).toBe(true)
    expect(isArchived({ sessionId: sid('a') }, desktop)).toBe(false)
  })
})

describe('overviewFrom', () => {
  it('nennt den dringendsten Status und zählt alle', () => {
    expect(overviewFrom(['ended', 'running', 'needs-you'])).toEqual({ count: 3, status: 'needs-you' })
    expect(overviewFrom([])).toEqual({ count: 0, status: undefined })
  })

  it('lässt beendet offen, solange ein Status fehlt', () => {
    expect(overviewFrom(['ended', undefined])).toEqual({ count: 2, status: undefined })
    expect(overviewFrom(['free', undefined])).toEqual({ count: 2, status: 'free' })
  })
})

describe('sortByStart', () => {
  it('ordnet nach dem frühesten bekannten Start, auch unter früheren IDs, dann nach ID', () => {
    const sessions = [
      listed(sid('spaet'), '/p', { createdAt: 50 }),
      listed(sid('weiter'), '/p', { createdAt: 40 }),
      listed(sid('ohne'), '/p', { lastModified: 30 }),
      listed(sid('gesehen'), '/p', { createdAt: 60 }),
      listed(sid('b-gleich'), '/p', { createdAt: 10 }),
      listed(sid('a-gleich'), '/p', { createdAt: 10 })
    ]
    const ids: Record<string, SessionId[]> = { weiter: sids('weiter', 'vorher') }
    const created: Record<string, number> = { vorher: 20 }
    const firstStarts: Record<string, number> = { gesehen: 25 }
    const sorted = sortByStart(
      sessions,
      (id) => ids[id] ?? [id],
      (id) => created[id],
      (id) => firstStarts[id]
    )
    expect(sorted.map((info) => info.sessionId)).toEqual(['a-gleich', 'b-gleich', 'weiter', 'gesehen', 'ohne', 'spaet'])
  })
})

describe('summaryAcrossIds', () => {
  it('nimmt Nachrichten der früheren ID, solange die neue keine hat', () => {
    const own = { model: undefined, continuedIn: 'x' }
    const earlier = [{ model: 'opus', origin: 'cli' as const, lastMessage: 'alt', recentMessages: ['alt'] }]
    expect(summaryAcrossIds(own, earlier)).toEqual({
      model: 'opus',
      origin: 'cli',
      lastMessage: 'alt',
      recentMessages: ['alt']
    })
  })

  it('behält die eigene Nachricht, nimmt aber die Herkunft über alle IDs', () => {
    expect(summaryAcrossIds({ lastMessage: 'neu' }, [{ origin: 'app' as const, lastMessage: 'alt' }])).toEqual({
      lastMessage: 'neu',
      origin: 'app'
    })
    expect(summaryAcrossIds({ lastMessage: 'neu' }, [])).toEqual({ lastMessage: 'neu' })
  })
})

describe('subagentsWithStatus', () => {
  it('stellt die laufenden nach vorn; ohne laufende Session ist der Status offen', () => {
    const found = [
      { id: 'fertig', meta: { name: 'F', ended: true } },
      { id: 'laeuft', meta: { name: 'L', ended: false } }
    ]
    expect(subagentsWithStatus(found, 'terminal')).toEqual([
      { id: 'laeuft', name: 'L', status: 'running' },
      { id: 'fertig', name: 'F', status: 'finished' }
    ])
    expect(subagentsWithStatus(found, 'nowhere').map(({ status }) => status)).toEqual(['finished', 'unknown'])
  })
})
