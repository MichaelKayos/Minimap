import { stopRunning } from '@src/main/sessions/stop-terminal'
import { vi } from 'vitest'
import type { StopDependencies } from '@src/main/quit'
import { aid, sid } from '@tests/fakes/session-id'
/** Das Beenden einer Session: Die Liste nennt sie frei im Hintergrund, `claude stop` gelingt. */
export const stop = {
  platform: { id: 'linux' },
  cli: { stop: vi.fn(async () => ({ stdout: '', stderr: '', exitCode: 0 })) },
  listedNow: vi.fn(async () => undefined),
  stopTerminal: stopRunning,
  listedAfresh: vi.fn(async () => ({
    status: 'free' as const,
    location: 'background' as const,
    attachId: aid('1234abcd')
  })),
  continuationOf: vi.fn(async () => undefined),
  pushNow: vi.fn(async () => {}),
  forgetLocation: vi.fn(),
  schedulePush: vi.fn(),
  terminals: {
    stopSession: vi.fn((_id, run) => run()),
    stopsSucceeded: vi.fn(),
    closeTerminal: vi.fn(async () => undefined),
    hasTerminalWork: vi.fn(() => false)
  }
} as unknown as StopDependencies

/** Die Sessions der Umgebung: eine beendete im Worktree `a`, eine laufende im Worktree `b`. */
export const sessions = {
  environmentSessions: vi.fn(async () => [
    {
      id: sid('1'),
      cwd: '/repo.worktrees/a',
      worktree: '/repo.worktrees/a',
      lastActivity: 0,
      archived: false,
      location: 'nowhere' as const
    },
    {
      id: sid('2'),
      cwd: '/repo.worktrees/b/src',
      worktree: '/repo.worktrees/b',
      lastActivity: 0,
      archived: true,
      location: 'background' as const
    }
  ])
}
