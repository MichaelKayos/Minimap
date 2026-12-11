import { describe, expect, it, vi } from 'vitest'
import { endFreeSessions, holdsIn } from '@src/main/git/worktree-holds'
import type { WorktreeHolds } from '@src/shared/git/worktree-holds'
import type { SessionLocation, SessionStatus } from '@src/shared/session'
import { sid, sids } from '@tests/fakes/session-id'

/** Was einen Worktree hält, frisch gelesen (worktree-management/18, Q38; Shells worktree-management/22). */
function activity(
  sessions: { worktree: string; location: SessionLocation; status?: SessionStatus }[],
  shellFolders: string[] = []
) {
  return {
    sessions: {
      environmentSessions: vi.fn(async () => sessions.map((session, index) => ({ id: sid(`s${index}`), ...session })))
    },
    terminals: {
      isStartingIn: vi.fn((_folder: string) => false),
      isResuming: vi.fn((_sessionId: string) => false),
      shellFolders: () => shellFolders
    }
  }
}

describe('Was hält den Worktree? (Q17, Q38)', () => {
  it('derselbe Ordner, wie Git und die Session ihn verschieden schreiben; freie zum Beenden, arbeitende sperren', async () => {
    const sources = activity([
      { worktree: 'C:/repo.worktrees/a', location: 'background', status: 'free' },
      { worktree: 'C:/repo.worktrees/a', location: 'app', status: 'needs-you' },
      { worktree: 'C:/repo.worktrees/b', location: 'background', status: 'running' }
    ])
    const holds = holdsIn('C:\\repo', sources, 'win32')
    expect(await holds('c:\\Repo.worktrees\\A')).toEqual({ ending: sids('s0'), sessions: 1, terminals: 0 })
    expect(await holds('C:\\repo.worktrees\\c')).toEqual({ ending: [], sessions: 0, terminals: 0 })
  })

  it('fragt frisch; eine beendete hält nur, solange sie fortgesetzt wird', async () => {
    const sources = activity([{ worktree: '/repo.worktrees/a', location: 'nowhere', status: 'ended' }])
    const holds = holdsIn('/repo', sources, 'posix')
    expect(await holds('/repo.worktrees/a')).toEqual({ ending: [], sessions: 0, terminals: 0 })
    expect(sources.sessions.environmentSessions).toHaveBeenCalledWith('/repo', { fresh: true })
    sources.terminals.isResuming.mockReturnValue(true)
    expect((await holds('/repo.worktrees/a')).sessions).toBe(1)
  })

  it('eine Session, die dort gerade startet, sperrt auch', async () => {
    const sources = activity([])
    sources.terminals.isStartingIn.mockReturnValue(true)
    expect((await holdsIn('/repo', sources, 'posix')('/repo.worktrees/a')).sessions).toBe(1)
  })

  it('Shells im Ordner des Worktrees oder darunter, in jeder Schreibweise; nicht daneben', async () => {
    const holds = holdsIn('C:\\repo', activity([], ['C:/repo.worktrees/a/src', 'C:\\repo']), 'win32')
    expect((await holds('c:\\Repo.worktrees\\A')).terminals).toBe(1)
    expect((await holds('C:\\repo.worktrees\\b')).terminals).toBe(0)
    const posix = holdsIn('/repo', activity([], ['/repo.worktrees/ab']), 'posix')
    expect((await posix('/repo.worktrees/a')).terminals).toBe(0)
  })
})

describe('Freie Sessions beenden (Q38)', () => {
  const free: WorktreeHolds = { ending: [], sessions: 0, terminals: 0 }

  it('beendet jede und sieht danach frisch nach', async () => {
    const guard = { end: vi.fn(async () => true), holds: vi.fn(async () => free) }
    expect(await endFreeSessions('/w', guard, sids('a', 'b'))).toBe(true)
    expect(guard.end.mock.calls).toEqual([[sid('a')], [sid('b')]])
    expect(guard.holds).toHaveBeenCalledWith('/w')
  })

  it('ohne freie Session beendet es nichts und liest nicht noch einmal', async () => {
    const guard = { end: vi.fn(async () => true), holds: vi.fn(async () => free) }
    expect(await endFreeSessions('/w', guard, [])).toBe(true)
    expect(guard.holds).not.toHaveBeenCalled()
  })

  it('endet eine nicht (sie arbeitet inzwischen), hört es auf', async () => {
    const guard = { end: vi.fn(async () => false), holds: vi.fn(async () => free) }
    expect(await endFreeSessions('/w', guard, sids('a', 'b'))).toBe(false)
    expect(guard.end).toHaveBeenCalledTimes(1)
  })

  it('nennt die Liste eine eben beendete noch kurz als frei, hält sie nicht; eine neue freie schon', async () => {
    const still = { end: vi.fn(async () => true), holds: vi.fn(async () => ({ ...free, ending: sids('a') })) }
    expect(await endFreeSessions('/w', still, sids('a'))).toBe(true)
    const fresh = { end: vi.fn(async () => true), holds: vi.fn(async () => ({ ...free, ending: sids('neu') })) }
    expect(await endFreeSessions('/w', fresh, sids('a'))).toBe(false)
  })

  it('hält danach wieder etwas, ist es kein Erfolg', async () => {
    const guard = { end: vi.fn(async () => true), holds: vi.fn(async () => ({ ...free, sessions: 1 })) }
    expect(await endFreeSessions('/w', guard, sids('a'))).toBe(false)
  })
})
