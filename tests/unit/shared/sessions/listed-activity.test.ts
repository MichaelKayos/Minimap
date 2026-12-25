import { describe, expect, it } from 'vitest'
import type { ListedAgent } from '@src/shared/claude/claude-cli'
import { track, visibleState, type TrackedActivity } from '@src/shared/sessions/listed-activity'
import { absolutePath } from '@src/shared/brands'
import { sid } from '@tests/fakes/session-id'

const listed = (fields: Partial<ListedAgent>): ListedAgent => ({ sessionId: sid('s1'), ...fields })

// Die Abfrage alle 2 Sekunden prüft `tests/unit/main/sessions/activity.test.ts`; hier nur der reine Teil.
describe('track', () => {
  it.each([
    [{ status: 'waiting', waitingFor: ' permission prompt ' }, 'needs-you', 'permission prompt'],
    [{ status: 'busy' }, 'running', undefined],
    [{ state: 'blocked' }, 'needs-you', undefined],
    [{ status: 'idle', state: 'working' }, 'running', undefined],
    [{ state: 'done' }, 'free', undefined],
    [{ state: 'stopped' }, undefined, undefined],
    [{ status: 'etwas' }, undefined, undefined]
  ])('liest %j als %s, wartet auf %s', (fields, status, waitingFor) => {
    const tracked = track(listed(fields), undefined, 0)
    expect({ status: tracked.status, waitingFor: tracked.waitingFor }).toEqual({ status, waitingFor })
  })

  it('liest Ort, Ordner, Start und nur einen vergebenen Namen', () => {
    const attachId = 'kurz' as ListedAgent['attachId']
    expect(
      track(listed({ kind: 'background', attachId, name: 'kurz', cwd: '/p', startedAt: 42 }), undefined, 0)
    ).toEqual({ location: 'background', hasProcess: false, attachId, cwd: '/p', runningSince: 42, name: undefined })
    expect(
      track(listed({ kind: 'interactive', name: 'Mein Name', cwd: 7, startedAt: '42' }), undefined, 0)
    ).toMatchObject({ location: 'terminal', cwd: undefined, runningSince: undefined, name: 'Mein Name' })
  })

  it('zeigt bei idle erst nach 5 Sekunden am Stück frei, bis dahin den bisherigen Status', () => {
    const busy = track(listed({ status: 'busy' }), undefined, 0)
    const idle = track(listed({ status: 'idle' }), busy, 1_000)
    expect(idle).toMatchObject({ status: 'running', idleSince: 1_000 })
    expect(track(listed({ status: 'idle' }), idle, 5_999).status).toBe('running')
    expect(track(listed({ status: 'idle' }), idle, 6_000).status).toBe('free')
    expect(track(listed({ status: 'idle' }), undefined, 0).status).toBeUndefined()
  })

  it('erkennt nach 5 Sekunden idle mit blocked einen Zug, der mit einer Frage endete (agent-inbox/62)', () => {
    const asking = { status: 'idle', state: 'blocked' }
    const first = track(listed(asking), track(listed({ status: 'busy' }), undefined, 0), 1_000)
    expect(first).toMatchObject({ status: 'needs-you', idleSince: 1_000 })
    expect(first.endedAsking).toBeUndefined()
    expect(track(listed(asking), first, 5_999).endedAsking).toBeUndefined()
    expect(track(listed(asking), first, 6_000)).toMatchObject({ status: 'needs-you', endedAsking: true })
  })

  it.each([{ status: 'waiting', state: 'blocked' }, { status: 'busy', state: 'blocked' }, { state: 'blocked' }])(
    'hält %j nie für einen beendeten Zug',
    (fields) => {
      const idle = track(listed({ status: 'idle', state: 'blocked' }), undefined, 0)
      expect(track(listed(fields), idle, 60_000).endedAsking).toBeUndefined()
    }
  )
})

describe('visibleState', () => {
  it('vergleicht nur, was die Oberfläche sieht, unabhängig von der Reihenfolge', () => {
    const a: TrackedActivity = { status: 'running', location: 'terminal', cwd: absolutePath('/a'), idleSince: 1 }
    const b: TrackedActivity = { status: 'free', location: 'background', name: 'B' }
    expect(visibleState(undefined)).toBe('')
    expect(
      visibleState(
        new Map([
          [sid('a'), a],
          [sid('b'), b]
        ])
      )
    ).toBe(
      visibleState(
        new Map([
          [sid('b'), b],
          [sid('a'), { ...a, cwd: absolutePath('/x'), idleSince: 9 }]
        ])
      )
    )
    expect(visibleState(new Map([[sid('a'), a]]))).not.toBe(
      visibleState(new Map([[sid('a'), { ...a, waitingFor: 'x' }]]))
    )
  })
})
