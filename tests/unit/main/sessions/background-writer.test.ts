import type { Page } from '@src/main/ports/page'
import { startNewSession } from '@src/main/sessions/new-session'
import { dependencies, folder, pageId, releaseNewSessionsOf } from './new-session-fakes'
import { expect, it, vi } from 'vitest'
import { checkedAttachId } from '@src/main/adapters/claude-cli'
import { backgroundWriter, pendingBackground } from '@src/main/sessions/background-writer'
import { watchActivity } from '@src/main/sessions/activity'
import { absolutePath } from '@src/shared/brands'
import { sid } from '@tests/fakes/session-id'

it('übernimmt einen kurz sichtbaren Start bereits bei der Ermittlung der Session-ID', async () => {
  const background = pendingBackground('posix')
  const dispose = vi.fn()
  const cwd = absolutePath('/repo')
  const attachId = checkedAttachId('kurz')
  const sessionId = sid('auftrag')
  const row = { sessionId, attachId, cwd, kind: 'background', status: 'busy' }
  const listAgents = vi.fn(async () => [row]).mockResolvedValueOnce([])
  const watch = watchActivity(
    {
      background,
      cli: { listAgents },
      data: { readHostApp: async () => undefined },
      log: { error: vi.fn(), info: vi.fn() }
    },
    () => true,
    vi.fn(),
    () => false,
    () => false
  )
  try {
    const writer = backgroundWriter({ holdBackground: background.hold }, cwd, { dispose })
    writer.accepted(attachId)
    expect(await watch.sessionIdOf(attachId)).toBe(sessionId)
    writer.dispose()
    expect(watch.activityOf(sessionId).location).toBe('background')
    expect(dispose).toHaveBeenCalledOnce()
  } finally {
    watch.dispose()
  }
})

it('übernimmt einen Start erst in die laufende Übersicht mit passender kurzer ID und passendem Ordner', async () => {
  vi.useFakeTimers()
  const background = pendingBackground('posix')
  const dispose = vi.fn()
  const cwd = absolutePath('/repo')
  const attachId = checkedAttachId('kurz')
  const row = { sessionId: sid('auftrag'), kind: 'background', cwd, attachId, status: 'busy' }
  background.hold({ attachId, cwd, lease: { dispose } })
  const listAgents = vi
    .fn(async () => [row])
    .mockResolvedValueOnce([{ ...row, cwd: absolutePath('/anders') }])
    .mockResolvedValueOnce([row, { ...row, sessionId: sid('zweiter') }])
  const watch = watchActivity(
    {
      background,
      cli: { listAgents },
      data: { readHostApp: async () => undefined },
      log: { error: vi.fn(), info: vi.fn() }
    },
    () => true,
    vi.fn(),
    () => false,
    () => false
  )
  try {
    await vi.advanceTimersByTimeAsync(2000)
    expect(dispose).not.toHaveBeenCalled()
    await vi.advanceTimersByTimeAsync(2000)
    expect(dispose).toHaveBeenCalledOnce()
    expect(watch.activityOf(row.sessionId).location).toBe('background')
    await vi.advanceTimersByTimeAsync(2000)
    expect(dispose).toHaveBeenCalledOnce()
  } finally {
    watch.dispose()
    vi.useRealTimers()
  }
})

it.each([
  { platform: 'win32', stored: 'C:/Repo', reported: 'c:\\repo', releases: 1 },
  { platform: 'win32', stored: 'C:/Repo', reported: 'C:/Other', releases: 0 },
  { platform: 'posix', stored: '/Repo', reported: '/repo', releases: 0 },
  { platform: 'posix', stored: '/Repo', reported: '/Repo', releases: 1 }
] as const)(
  'gleicht aktive und beendete Starts in $stored mit $reported ab',
  async ({ platform, stored, reported, releases }) => {
    const cwd = absolutePath(stored)
    const attachId = checkedAttachId('kurz')
    const background = pendingBackground(platform)
    const live = vi.fn()
    const ended = vi.fn()
    background.hold({ attachId, cwd, lease: { dispose: live } })
    const row = { attachId, cwd: absolutePath(reported), location: 'background' as const }
    await background.begin()(new Map([[sid('start'), row]]), async () => [])
    expect(live).toHaveBeenCalledTimes(releases)
    background.hold({ attachId, cwd, lease: { dispose: ended } })
    const stopped = async () => [
      { sessionId: sid('start'), attachId, cwd: row.cwd, kind: 'background', state: 'stopped' }
    ]
    await background.begin()(new Map(), stopped)
    await background.begin()(new Map(), stopped)
    expect(ended).toHaveBeenCalledTimes(releases)
    expect(live).toHaveBeenCalledTimes(releases)
  }
)

it.each(['not-started', 'unclear-start'] as const)(
  'übernimmt beim Terminalstart die belegte Fehlerart %s',
  async (kind) => {
    const dispose = vi.fn()
    const holdBackground = vi.fn()
    const owner = { id: pageId() } as Page
    const deps = { ...dependencies(vi.fn()), reserveManual: async () => ({ dispose }), holdBackground }
    try {
      const result = await startNewSession(deps, folder, { folder: '' }, owner, undefined, async () => ({
        stdout: '',
        stderr: '',
        exitCode: 1,
        failure: { kind, message: 'Start' }
      }))
      expect(result).toMatchObject({ ok: false, failure: { kind } })
      expect(dispose).toHaveBeenCalledTimes(kind === 'not-started' ? 1 : 0)
      expect(holdBackground).toHaveBeenCalledTimes(kind === 'unclear-start' ? 1 : 0)
    } finally {
      releaseNewSessionsOf(owner)
    }
  }
)
