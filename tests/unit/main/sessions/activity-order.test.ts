import { afterEach, expect, it, vi } from 'vitest'
import recording from '../../../../fixtures/claude-cli/2.1.336/agents.json'
import laterRecording from '../../../../fixtures/claude-cli/2.1.337/agents-states.json'
import { claudeCli } from '@src/main/adapters/claude-cli'
import { watchActivity } from '@src/main/sessions/activity'
import { sid } from '@tests/fakes/session-id'

const job = recording.find(({ kind }) => kind === 'background')!
const before = sid(job.sessionId)
const after = sid('bbbbbbbb-0000-4000-8000-000000000002')
const snapshot = (agents: unknown[]) => ({ exitCode: 0, stdout: JSON.stringify(agents), stderr: '' })
const blocked = laterRecording.find(({ state }) => state === 'blocked')!
const current = { ...blocked, sessionId: after, id: job.id }

afterEach(() => vi.useRealTimers())

it('eine überholte Statusabfrage kann nach /clear keinen alten Stand veröffentlichen', async () => {
  vi.useFakeTimers()
  vi.setSystemTime(0)
  let answerOld!: (result: ReturnType<typeof snapshot>) => void
  const delayed = new Promise<ReturnType<typeof snapshot>>((resolve) => (answerOld = resolve))
  const runClaude = vi
    .fn()
    .mockResolvedValueOnce(snapshot([job]))
    .mockReturnValueOnce(delayed)
    .mockResolvedValue(snapshot([current]))
  const cleared = vi.fn()
  const watch = watchActivity(
    {
      cli: claudeCli({ runClaude }),
      data: { readHostApp: async () => undefined },
      log: { error: vi.fn(), info: vi.fn() }
    },
    () => true,
    vi.fn(),
    (id) => id === before,
    () => false,
    () => true,
    cleared
  )

  await vi.advanceTimersByTimeAsync(2_000)
  expect(runClaude).toHaveBeenCalledTimes(2)
  expect(await watch.listedAfresh(after)).toMatchObject({ status: 'needs-you', attachId: job.id })
  expect(cleared.mock.calls).toEqual([[before, after]])
  answerOld(snapshot([job]))
  await vi.advanceTimersByTimeAsync(0)

  expect(watch.activityOf(before)).toEqual({ status: 'ended', location: 'nowhere' })
  expect(watch.activityOf(after).status).toBe('needs-you')
  expect(cleared.mock.calls).toEqual([[before, after]])
  watch.dispose()
})

it('fehlende und mehrdeutige Einträge belegen keine neue Session zur Attach-ID', async () => {
  vi.useFakeTimers()
  vi.setSystemTime(0)
  const runClaude = vi
    .fn()
    .mockResolvedValueOnce(snapshot([job]))
    .mockResolvedValueOnce(snapshot([]))
    .mockResolvedValueOnce(snapshot([job, current, current]))
    .mockResolvedValueOnce(snapshot([job]))
    .mockResolvedValueOnce(snapshot([job, current]))
    .mockResolvedValue(snapshot([current]))
  const cleared = vi.fn()
  const watch = watchActivity(
    {
      cli: claudeCli({ runClaude }),
      data: { readHostApp: async () => undefined },
      log: { error: vi.fn(), info: vi.fn() }
    },
    () => true,
    vi.fn(),
    () => false,
    () => false,
    () => true,
    cleared
  )

  await vi.advanceTimersByTimeAsync(0)
  expect(await watch.sessionIdOf(job.id!)).toBeUndefined()
  expect(await watch.sessionIdOf(job.id!)).toBeUndefined()

  expect(cleared).not.toHaveBeenCalled()
  expect(watch.clearedFrom(after)).toBeUndefined()
  await watch.listedAfresh(before)
  await watch.listedAfresh(after)
  expect(cleared).not.toHaveBeenCalled()
  await watch.listedAfresh(after)
  expect(cleared.mock.calls).toEqual([[before, after]])
  watch.dispose()
})
