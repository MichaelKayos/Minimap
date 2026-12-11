import { describe, expect, it, vi } from 'vitest'
import { endFreeSessions, holdsIn } from '@src/main/git/worktree-holds'
import type { EndFree, WorktreeHolds } from '@src/shared/git/worktree-holds'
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
  /** Ohne echtes Warten: zählt nur, wie oft gewartet wurde. */
  const guardWith = (end: () => Promise<EndFree>, ...answers: WorktreeHolds[]) => {
    const left = [...answers]
    return {
      end: vi.fn(end),
      holds: vi.fn(async () => (left.length > 1 ? left.shift()! : (left[0] ?? free))),
      wait: vi.fn(async () => {})
    }
  }

  it('beendet jede und sieht danach frisch nach', async () => {
    const guard = guardWith(async () => 'ended')
    expect(await endFreeSessions('/w', guard, sids('a', 'b'))).toBe('ended')
    expect(guard.end.mock.calls).toEqual([[sid('a')], [sid('b')]])
    expect(guard.holds).toHaveBeenCalledWith('/w')
  })

  it('ohne freie Session beendet es nichts und liest nicht noch einmal', async () => {
    const guard = guardWith(async () => 'ended')
    expect(await endFreeSessions('/w', guard, [])).toBe('ended')
    expect(guard.holds).not.toHaveBeenCalled()
  })

  it('arbeitet eine inzwischen, hört es auf: `running`', async () => {
    const guard = guardWith(async () => 'working')
    expect(await endFreeSessions('/w', guard, sids('a', 'b'))).toBe('running')
    expect(guard.end).toHaveBeenCalledTimes(1)
  })

  it('scheitert das Beenden, sagt es das ehrlich: `stop-failed`, nicht „läuft“', async () => {
    const guard = guardWith(async () => 'failed')
    expect(await endFreeSessions('/w', guard, sids('a', 'b'))).toBe('stop-failed')
    expect(guard.end).toHaveBeenCalledTimes(1)
  })

  it('wartet, bis die beendete nicht mehr läuft, erst dann weiter', async () => {
    const guard = guardWith(async () => 'ended', { ...free, ending: sids('a') }, { ...free, ending: sids('a') }, free)
    expect(await endFreeSessions('/w', guard, sids('a'))).toBe('ended')
    expect(guard.holds).toHaveBeenCalledTimes(3)
    expect(guard.wait).toHaveBeenCalledTimes(2)
  })

  it('läuft sie nach der Frist noch, entfernt es nichts: `stop-failed`', async () => {
    const guard = guardWith(async () => 'ended', { ...free, ending: sids('a') })
    expect(await endFreeSessions('/w', guard, sids('a'))).toBe('stop-failed')
    expect(guard.wait.mock.calls.length).toBeGreaterThan(0)
  })

  it('eine neue freie Session oder etwas, das sperrt: `running`', async () => {
    expect(
      await endFreeSessions(
        '/w',
        guardWith(async () => 'ended', { ...free, ending: sids('neu') }),
        sids('a')
      )
    ).toBe('running')
    expect(
      await endFreeSessions(
        '/w',
        guardWith(async () => 'ended', { ...free, sessions: 1 }),
        sids('a')
      )
    ).toBe('running')
  })
})
