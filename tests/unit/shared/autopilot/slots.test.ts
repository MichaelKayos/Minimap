import { describe, expect, it } from 'vitest'
import { ADOPT_MS, adoptedFailures, occupiedSlots, occupyingSessions, reservedSlots } from '@src/shared/autopilot/slots'
import type { SessionId } from '@src/shared/brands'
import { sid } from '@tests/fakes/session-id'
import { session } from '../../builders'

/** Die Plätze des Autopiloten (Q8, Q43) und die Session nach `launched`. */

const running = (...ids: string[]): Set<SessionId> => new Set(ids.map((id) => sid(id)))
const runningIn = (id: string, worktree: string, automatic = false) =>
  session({ id, status: 'running', location: 'background', worktree, ...(automatic && { automatic: true as const }) })

describe('Belegte Plätze', () => {
  it('belegt nur Sessions des Autopiloten mit Status läuft', () => {
    const sessions = [
      session({ id: 'läuft', status: 'running', automatic: true }),
      session({ id: 'braucht', status: 'needs-you', automatic: true }),
      session({ id: 'frei', status: 'free', automatic: true }),
      session({ id: 'von-hand', status: 'running' })
    ]
    expect(occupyingSessions(sessions, { failures: [], runs: [] })).toEqual(running('läuft'))
  })

  it('belegt die laufende Session eines offenen Laufs, auch ohne Zeichen „automatisch“ (nicht gespeichert)', () => {
    const sessions = [session({ id: 'a', status: 'running' }), session({ id: 'b', status: 'running' })]
    const runs = [{ sessionId: sid('a') }, { sessionId: sid('b'), end: 5 }]
    expect(occupyingSessions(sessions, { failures: [], runs })).toEqual(running('a'))
  })

  it('belegt die Session eines Fehlstarts, die läuft (link-failed, nach launched gefunden)', () => {
    const sessions = [runningIn('a', '/wt/f-01'), runningIn('b', '/wt/f-02')]
    const failures = [{ ticket: 't1', at: 1, worktree: '/wt/f-01', launched: true as const, sessionId: sid('a') }]
    expect(occupyingSessions(sessions, { failures, runs: [] })).toEqual(running('a'))
  })

  it('belegt keine eigene Session des Nutzers im Worktree eines Fehlstarts mit launched (Q8)', () => {
    const failures = [{ ticket: 't1', at: 1, worktree: '/wt/f-01', launched: true as const, sessionId: sid('a') }]
    const runs = [{ end: 1 }]
    expect(occupyingSessions([runningIn('eigene', '/wt/f-01')], { failures, runs })).toEqual(new Set())
  })

  it('zählt laufende Starts, gelungene ohne laufende Session und freigehaltene Plätze, jede Session einmal', () => {
    const settling = [{ sessionId: sid('neu') }, { sessionId: sid('läuft') }]
    expect(occupiedSlots({ starting: new Set(['x']), settling, running: running('läuft'), reserved: 1 })).toBe(4)
  })
})

describe('Die Session nach launched (Q43)', () => {
  const failure = { ticket: 't1', at: 1_000, worktree: 'C:\\wt\\f-01', launched: true as const }

  it('findet sie im Worktree des Tickets, auch wenn Git den Pfad unter Windows anders schreibt (Integration P1)', () => {
    const sessions = [runningIn('a', 'C:/wt/f-01')]
    expect(adoptedFailures([failure], sessions, { now: 2_000, platform: 'win32' })).toEqual([
      { ...failure, sessionId: sid('a') }
    ])
  })

  it('hält ihr bis dahin einen Platz frei, höchstens bis zur Frist', () => {
    expect(reservedSlots([failure], 2_000)).toBe(1)
    expect(reservedSlots([failure], 1_000 + ADOPT_MS)).toBe(0)
    expect(reservedSlots([{ ...failure, sessionId: sid('a') }], 2_000)).toBe(0)
  })

  it('nimmt nach der Frist keine Session mehr: eine spätere gehört dem Nutzer', () => {
    const failures = [failure]
    expect(
      adoptedFailures(failures, [runningIn('a', 'C:/wt/f-01')], { now: 1_000 + ADOPT_MS, platform: 'win32' })
    ).toBe(failures)
  })

  it('nimmt keine automatische, keine beendete und keine aus einem anderen Worktree', () => {
    const failures = [failure]
    const sessions = [
      runningIn('auto', 'C:/wt/f-01', true),
      session({ id: 'chat', kind: 'native', status: 'running', worktree: 'C:/wt/f-01' }),
      session({ id: 'aus', status: 'ended', worktree: 'C:/wt/f-01' }),
      runningIn('fremd', 'C:/wt/f-02')
    ]
    expect(adoptedFailures(failures, sessions, { now: 2_000, platform: 'win32' })).toBe(failures)
  })
})
