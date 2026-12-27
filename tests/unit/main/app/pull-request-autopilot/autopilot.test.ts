/**
 * Vom Label am Pull Request bis zur Session (workflows/74): wann ein Autopilot startet, wann ein Ereignis wartet und
 * womit seine Session startet.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { UNATTENDED_DENIED } from '@src/shared/cli-calls/claude-runs'
import { labels, pull } from '@tests/fakes/watched-pulls'
import { setUp, tree } from './harness'

const MINUTE = 60_000
const last = (run: ReturnType<Awaited<ReturnType<typeof setUp>>['runs']>[number] | undefined) => run?.checkpoints.at(-1)

beforeEach(() => void vi.useFakeTimers({ toFake: ['Date'] }))
afterEach(() => void vi.useRealTimers())

describe('Start durch ein Label', () => {
  it('startet eine unbeaufsichtigte Session im Worktree des Pull Requests, die nicht mergen darf', async () => {
    const { label, runs, start, prepareWorkspace } = await setUp()
    await label(2)
    await vi.waitFor(() => expect(start).toHaveBeenCalledOnce())
    expect(runs()).toMatchObject([{ unattended: true, pull: { number: '2', branch: 'feature/2' } }])
    expect(prepareWorkspace).toHaveBeenCalledOnce()
    const [args, options] = start.mock.calls[0] ?? []
    expect(options).toMatchObject({ cwd: tree })
    expect(args).toEqual(expect.arrayContaining(['Setze PR 2 um', ...UNATTENDED_DENIED]))
    expect(args?.join(' ')).toMatch(/--permission-mode[ =]auto/)
  })

  it('gibt einem nur lesenden Schritt auch unbeaufsichtigt nur Leserechte', async () => {
    const { label, start } = await setUp({ step: { rights: 'read-only' } })
    await label(2)
    await vi.waitFor(() => expect(start).toHaveBeenCalledOnce())
    expect(start.mock.calls[0]?.[0].join(' ')).toMatch(/--permission-mode[ =]plan/)
  })

  it('lässt einen von Hand gestarteten Lauf vor dem Schreiben fragen und schränkt ihn nicht ein', async () => {
    const { app, page, input, start } = await setUp()
    expect(await app.monitor.start({ ...input, values: { 'start.pr': '2' } }, page)).not.toHaveProperty('reason')
    await vi.waitFor(() => expect(start).toHaveBeenCalledOnce())
    const args = start.mock.calls[0]?.[0].join(' ')
    expect(args).not.toMatch(/--permission-mode[ =]auto/)
    expect(args).not.toContain(UNATTENDED_DENIED[0])
  })

  it('lässt sich nicht einschalten, wenn der Anbieter nicht unbeaufsichtigt startet', async () => {
    const { activated, row } = await setUp({ unattended: false })
    expect(activated).toEqual([{ reason: 'unattended' }])
    expect(row()).toBeUndefined()
  })
})

describe('Beanspruchte Pull Requests', () => {
  it('startet nichts, wenn er jemand anderem zugewiesen ist, auch später nicht', async () => {
    const { label, read, tick, runs } = await setUp()
    await label(2, { assignees: ['Kim', 'alex'] })
    await read(pull(2, { labels: labels('ready-for-dev') }))
    await tick()
    expect(runs()).toEqual([])
  })

  it('startet mit der eigenen Zuweisung, gleich wie der Login geschrieben ist', async () => {
    const { label, runs } = await setUp()
    await label(2, { assignees: ['Kim'] })
    expect(runs()).toHaveLength(1)
  })

  it.each([
    ['der Login', { login: null }, {}],
    ['die Zuweisung', {}, { assignees: null }]
  ])('wartet, solange sich %s nicht lesen lässt, und startet danach einmal', async (_, account, changes) => {
    const { world, label, read, tick, runs } = await setUp()
    Object.assign(world, account)
    await label(2, changes)
    await tick()
    expect(runs()).toEqual([])
    world.login = 'kim'
    await read(pull(2, { labels: labels('ready-for-dev') }))
    await tick()
    await tick()
    expect(runs()).toHaveLength(1)
  })
})

describe('Ein Ereignis, das noch nicht starten kann', () => {
  it('wartet bei einem Lauf zugleich auf dessen Ende und startet dann genau einmal, auch nach einem Neustart', async () => {
    const { label, tick, runs, cancel, restart } = await setUp()
    await label(2)
    await label(3)
    await tick()
    expect(runs()).toHaveLength(1)
    restart()
    expect(cancel()).not.toHaveProperty('reason')
    await tick()
    await tick()
    expect(runs().map((run) => run.pull?.number)).toEqual(expect.arrayContaining(['2', '3']))
    expect(runs()).toHaveLength(2)
  })

  it('startet zwei Pull Requests zugleich, wenn zwei erlaubt sind', async () => {
    const { label, runs, row } = await setUp({ parallel: 2 })
    await label(2)
    await label(3)
    expect(row()).toMatchObject({ parallel: 2 })
    expect(runs()).toHaveLength(2)
  })

  it('lässt am selben Pull Request nur einen Lauf schreiben; mehrere Ereignisse ergeben danach einen', async () => {
    const { label, tick, runs, cancel } = await setUp({ parallel: 3 })
    await label(2)
    await label(2)
    await label(2)
    expect(runs()).toHaveLength(1)
    await cancel()
    await tick()
    await tick()
    expect(runs()).toHaveLength(2)
  })

  it('zählt einen Lauf, der nur liest, nicht als Schreiber', async () => {
    const { label, runs } = await setUp({ parallel: 2, step: { rights: 'read-only' } })
    await label(2)
    await label(2)
    expect(runs()).toHaveLength(2)
  })

  it('wartet nach dem Start der App, bis der Anbieter geprüft ist, und setzt nicht aus', async () => {
    const { world, label, tick, start, row, restart } = await setUp()
    world.checking = true
    restart()
    await label(2)
    await tick()
    expect(start).not.toHaveBeenCalled()
    expect(row()).toMatchObject({ status: 'active' })
    world.checking = false
    await tick()
    await vi.waitFor(() => expect(start).toHaveBeenCalledOnce())
  })

  it('startet erst, wenn das Fenster geladen ist', async () => {
    const { world, label, tick, runs, start } = await setUp()
    world.loading = true
    await label(2)
    expect(runs()).toEqual([])
    world.loading = false
    await tick()
    await vi.waitFor(() => expect(start).toHaveBeenCalledOnce())
  })

  it.each(['loading', 'gone'] as const)(
    'hält vor dem Senden ohne Fenster (%s) an und sendet später einmal',
    async (kind) => {
      const { world, label, tick, runs, start, prepareWorkspace } = await setUp()
      const prepare = prepareWorkspace.getMockImplementation()
      prepareWorkspace.mockImplementationOnce(async (input) => {
        world[kind] = true
        return prepare ? prepare(input) : { reason: 'unavailable' }
      })
      await label(2)
      await vi.waitFor(() =>
        expect(last(runs()[0])).toMatchObject({ blockedBy: 'window', state: { status: 'blocked' } })
      )
      await tick()
      expect(start).not.toHaveBeenCalled()
      world[kind] = false
      await tick()
      await tick()
      await vi.waitFor(() => expect(start).toHaveBeenCalledOnce())
      expect(runs()).toHaveLength(1)
    }
  )
})

describe('Anhalten vor dem Senden', () => {
  it.each(['branch-behind', 'branch-diverged', 'fetch-failed', 'checkout-busy'] as const)(
    'sendet nichts, wenn der Worktree nicht zu haben ist (%s), und wiederholt es auf Wunsch',
    async (reason) => {
      const { app, page, label, tick, runs, start, prepareWorkspace } = await setUp()
      prepareWorkspace.mockResolvedValueOnce({ reason })
      await label(2)
      await vi.waitFor(() => expect(last(runs()[0])).toMatchObject({ blockedBy: reason, state: { status: 'blocked' } }))
      await tick()
      expect(start).not.toHaveBeenCalled()
      const run = runs()[0]
      const point = last(run)
      if (!run || !point?.invocationId) throw new Error('Lauf fehlt')
      const { sequence, invocationId } = point
      await app.monitor.control({ kind: 'retry', runId: run.runId, sequence, invocationId }, page)
      await vi.waitFor(() => expect(start).toHaveBeenCalledOnce())
    }
  )

  it('nennt ein gesperrtes Flag des Nutzers als Grund', async () => {
    const { world, label, runs, start } = await setUp()
    world.extra = ['--bg']
    await label(2)
    await vi.waitFor(() =>
      expect(last(runs()[0])).toMatchObject({ blockedBy: 'flag-locked', state: { status: 'blocked' } })
    )
    expect(start).not.toHaveBeenCalled()
  })

  it('nennt eigene Hooks des Repos als Grund und legt keinen Worktree an', async () => {
    const { world, label, runs, start } = await setUp()
    world.hooks = true
    await label(2)
    await vi.waitFor(() =>
      expect(last(runs()[0])).toMatchObject({ blockedBy: 'git-config', state: { status: 'blocked' } })
    )
    expect(start).not.toHaveBeenCalled()
  })

  it('nennt einen Ordner ohne Vertrauen als Grund und startet nach der Bestätigung mit „Wiederholen“', async () => {
    const { app, page, label, runs, start } = await setUp()
    start.mockResolvedValueOnce({ stdout: '', stderr: 'Workspace not trusted. Run `claude` once.', exitCode: 1 })
    await label(2)
    await vi.waitFor(() =>
      expect(last(runs()[0])).toMatchObject({ blockedBy: 'workspace-trust', state: { status: 'blocked' } })
    )
    const run = runs()[0]
    const point = last(run)
    if (!run || !point?.invocationId) throw new Error('Lauf fehlt')
    const { sequence, invocationId } = point
    await app.monitor.control({ kind: 'retry', runId: run.runId, sequence, invocationId }, page)
    await vi.waitFor(() => expect(start).toHaveBeenCalledTimes(2))
    await vi.waitFor(() => expect(last(runs()[0])?.blockedBy).toBeUndefined())
  })

  it('meldet der Ansicht, wenn das Wartende gestartet ist', async () => {
    const { changed, label, row, start } = await setUp()
    const shown: unknown[] = []
    changed.mockImplementation((runId) => void (runId || shown.push(row()?.queued)))
    await label(2)
    await vi.waitFor(() => expect(start).toHaveBeenCalledOnce())
    expect(shown).toContain(1)
    expect(shown.at(-1) ?? 0).toBe(0)
  })
})

describe('Aussetzen', () => {
  it('prüft die Werte des Ereignisses wie ein Start von Hand auf Geheimnisse', async () => {
    const on = { where: undefined, inputs: { pr: 'label' } }
    const { read, runs, row } = await setUp({ on })
    await read(pull(2, { labels: labels('ghp_' + 'a1B2'.repeat(9)) }))
    expect(runs()).toEqual([])
    expect(row()).toMatchObject({ status: 'paused', reason: 'sensitive' })
  })

  it('setzt aus, statt am selben Pull Request im Kreis zu laufen', async () => {
    const { label, runs, row, cancel } = await setUp()
    for (let round = 0; round < 3; round++) {
      await label(2)
      expect(runs()).toHaveLength(round + 1)
      const open = runs().findIndex((run) => last(run)?.state.status !== 'cancelled')
      await cancel(open)
    }
    await label(2)
    expect(runs()).toHaveLength(3)
    expect(row()).toMatchObject({ status: 'paused', reason: 'loop' })
  })
})

describe('Während die Session arbeitet', () => {
  const facts = { kind: 'facts', pull: '{{start.pr}}', minutes: 60, conditions: [{ kind: 'checks-passed' }] }

  it('braucht dich zwei Minuten nach einer Frage der Session, nicht erst zur Frist', async () => {
    const { world, label, tick, runs, start } = await setUp({ step: { completion: facts } })
    await label(2)
    await vi.waitFor(() => expect(start).toHaveBeenCalledOnce())
    await vi.waitFor(() => expect(last(runs()[0])?.state.pending[0]?.questionId).toBeDefined())
    const before = last(runs()[0])?.state.pending[0]?.questionId
    world.session = 'asking'
    await tick()
    expect(last(runs()[0])?.state.pending[0]?.questionId).toBe(before)
    vi.setSystemTime(Date.now() + 2 * MINUTE)
    await tick()
    await vi.waitFor(() => expect(last(runs()[0])?.state.pending[0]?.questionId).not.toBe(before))
  })

  it('prüft nach dem Ausschalten weiter, startet aber nichts Neues', async () => {
    const { world, app, input, label, read, tick, runs, start } = await setUp({ step: { completion: facts } })
    await label(2, { checks: 'running' })
    await vi.waitFor(() => expect(start).toHaveBeenCalledOnce())
    await vi.waitFor(() => expect(last(runs()[0])?.state.pending[0]?.questionId).toBeDefined())
    expect(await app.monitor.triggers.deactivate(input.plan.file)).toEqual({ ok: true })
    await label(3)
    world.session = 'resting'
    await tick()
    vi.setSystemTime(Date.now() + 2 * MINUTE)
    await read(pull(2, { checks: 'passed' }))
    await vi.waitFor(async () => {
      await tick()
      expect(last(runs()[0])?.state.status).toBe('completed')
    })
    expect(runs()).toHaveLength(1)
  })
})
