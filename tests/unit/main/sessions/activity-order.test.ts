import { afterEach, expect, it, vi } from 'vitest'
import recording from '@fixtures/claude-cli/2.1.336/agents.json'
import laterRecording from '@fixtures/claude-cli/2.1.337/agents-states.json'
import { claudeCli } from '@src/main/adapters/claude-cli'
import { watchActivity } from '@src/main/sessions/activity'
import { sid } from '@tests/fakes/session-id'
import { createTerminals } from '@src/main/terminal'
import { createConnectionScopes } from '@src/main/page/connection-scope'
import { fakePage } from '@tests/fakes/connection'
import { fakePtyPort } from '@tests/fakes/pty'
import type { AttachId } from '@src/main/ports/claude-cli'
import { cliCallsOn } from '@tests/fakes/cli-calls'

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
      cli: claudeCli(cliCallsOn({ runClaude })),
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
      cli: claudeCli(cliCallsOn({ runClaude })),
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

it.each([
  { name: 'leere Abfrage', gap: [] },
  { name: 'Session ohne Attach-ID', gap: [{ ...job, id: undefined }] }
])('meldet /clear trotz $name zwischen beiden IDs', async ({ gap }) => {
  const runClaude = vi
    .fn()
    .mockResolvedValueOnce(snapshot([job]))
    .mockResolvedValueOnce(snapshot(gap))
    .mockResolvedValueOnce(snapshot([current]))
  const cleared = vi.fn()
  const watch = watchActivity(
    {
      cli: claudeCli(cliCallsOn({ runClaude })),
      data: { readHostApp: async () => undefined },
      log: { error: vi.fn(), info: vi.fn() }
    },
    () => false,
    vi.fn(),
    () => true,
    () => false,
    () => true,
    cleared
  )
  try {
    expect(await watch.listedAfresh(before)).toMatchObject({ attachId: job.id })
    expect((await watch.listedAfresh(before))?.attachId).toBeUndefined()
    expect(watch.clearedFrom(after)).toBeUndefined()
    expect(await watch.listedAfresh(after)).toMatchObject({ attachId: job.id })
    expect(cleared).toHaveBeenCalledExactlyOnceWith(before, after)
    expect(watch.clearedFrom(after)).toBe(before)
    expect(runClaude).toHaveBeenCalledTimes(3)
  } finally {
    watch.dispose()
  }
})

it.each([
  { name: 'verlorene Verbindung', pending: false },
  { name: 'wartende Prüfung', pending: true }
])('/clear nach leerer Abfrage: $name behält keine zweite Schreibfreigabe', async ({ pending }) => {
  const runClaude = vi
    .fn()
    .mockResolvedValueOnce(snapshot([job]))
    .mockResolvedValueOnce(snapshot([]))
    .mockResolvedValueOnce(snapshot([current]))
  const ptys = fakePtyPort()
  const scopes = createConnectionScopes(vi.fn())
  const terminals = createTerminals({
    pty: ptys.port,
    attachSession: ({ attachId }) => ({ file: 'claude', args: ['attach', attachId!], env: {}, startMarker: null }),
    log: { info: vi.fn() },
    scopeOf: scopes.scopeOf
  })
  const watch = watchActivity(
    {
      cli: claudeCli(cliCallsOn({ runClaude })),
      data: { readHostApp: async () => undefined },
      log: { error: vi.fn(), info: vi.fn() }
    },
    () => false,
    vi.fn(),
    terminals.isAttached,
    terminals.isStopping,
    () => true,
    terminals.clearedTerminal
  )
  const owner = fakePage(1)
  const other = fakePage(2)
  const size = { cols: 80, rows: 24 }
  const check =
    (id: typeof before) =>
    async ({ attachId }: { attachId?: AttachId | undefined }) =>
      attachId ? { id, attachId, cwd: '/repo' } : (false as const)
  let enterCheck!: () => void
  let releaseCheck!: () => void
  const checking = new Promise<void>((resolve) => (enterCheck = resolve))
  const held = new Promise<void>((resolve) => (releaseCheck = resolve))
  try {
    const old = terminals.attachSession(before, size, owner, {
      lookUp: async () => (await watch.listedAfresh(before))?.attachId,
      async check(input) {
        enterCheck()
        await held
        return check(before)(input)
      }
    })
    await checking
    if (!pending) {
      releaseCheck()
      expect(await old).toEqual({ ok: true, attached: true })
      ptys.last().exit({ kind: 'host-lost' })
    }
    expect(await watch.listedAfresh(before)).toBeUndefined()

    const next = await terminals.attachSession(after, size, other, {
      lookUp: async () => (await watch.listedAfresh(after))?.attachId,
      check: check(after)
    })
    releaseCheck()
    if (pending) {
      expect(await old).toEqual({ ok: true, attached: false })
      expect(next).toEqual({ ok: true, attached: true })
    } else {
      expect(next).toMatchObject({ ok: false, failure: { kind: 'busy' } })
    }
    expect(ptys.spawned).toHaveLength(1)
    expect(runClaude).toHaveBeenCalledTimes(3)
  } finally {
    releaseCheck()
    watch.dispose()
    scopes.dispose()
    for (const pty of ptys.spawned) pty.exit()
  }
})

it.each([
  { name: 'laufendes Attach', startedAtOnce: true, lost: false },
  { name: 'wartender PTY-Start', startedAtOnce: false, lost: false },
  { name: 'ungeklärtes Ende', startedAtOnce: true, lost: true }
])('mehrdeutige Attach-ID: $name behält die einzige Schreibfreigabe', async ({ lost, startedAtOnce }) => {
  const runClaude = vi
    .fn()
    .mockResolvedValueOnce(snapshot([job]))
    .mockResolvedValue(snapshot([job, current]))
  const ptys = fakePtyPort({ startedAtOnce })
  const scopes = createConnectionScopes(vi.fn())
  const terminals = createTerminals({
    pty: ptys.port,
    attachSession: ({ attachId }) => ({ file: 'claude', args: ['attach', attachId!], env: {}, startMarker: null }),
    log: { info: vi.fn() },
    scopeOf: scopes.scopeOf
  })
  const watch = watchActivity(
    {
      cli: claudeCli(cliCallsOn({ runClaude })),
      data: { readHostApp: async () => undefined },
      log: { error: vi.fn(), info: vi.fn() }
    },
    () => false,
    vi.fn(),
    terminals.isAttached,
    terminals.isStopping,
    () => true,
    terminals.clearedTerminal
  )
  const owner = fakePage(1)
  const other = fakePage(2)
  const size = { cols: 80, rows: 24 }
  const open = (id: typeof before, page: typeof owner) =>
    terminals.attachSession(id, size, page, {
      lookUp: async () => (await watch.listedAfresh(id))?.attachId,
      check: async ({ attachId }) => (attachId ? { id, attachId, cwd: '/repo' } : false)
    })
  try {
    expect(await open(before, owner)).toEqual({ ok: true, attached: true })
    const writer = ptys.last()
    if (lost) writer.exit({ kind: 'host-lost' })

    expect(await watch.listedAfresh(after)).toMatchObject({ attachId: job.id })
    expect(watch.clearedFrom(after)).toBeUndefined()
    const result = await open(after, other)
    if (lost) expect(result).toMatchObject({ ok: false, failure: { kind: 'busy' } })
    else expect(result).toEqual({ ok: true, attached: false })
    expect(ptys.spawned).toEqual([writer])

    if (!lost) {
      expect(await open(before, owner)).toEqual({ ok: true, attached: true })
      expect(ptys.spawned).toEqual([writer])
      writer.exit()
      expect(await open(after, other)).toEqual({ ok: true, attached: true })
      expect(ptys.spawned).toHaveLength(2)
    }
  } finally {
    watch.dispose()
    scopes.dispose()
    for (const pty of ptys.spawned) pty.exit()
  }
})
