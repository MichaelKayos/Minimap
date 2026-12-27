import { describe, expect, it, vi } from 'vitest'
import { createPrepareAgain } from '@src/main/git/prepare-again'
import type { WorktreeActivity } from '@src/main/git/worktree-holds'
import type { PrepareResult } from '@src/shared/git/worktree-preparation'
import type { Session } from '@src/shared/session'
import { fakeWorktreeFiles } from '../../../fakes/worktree-files'
import { sid } from '../../../fakes/session-id'

const ENV = '/repo'
const WORKTREE = '/repo.worktrees/a-01'

type Listed = Pick<Session, 'id' | 'worktree' | 'location' | 'status'>

/** „Vorbereiten“ mit einem Worktree, der nicht vorbereitet ist; `prepare` antwortet wie die Vorbereitung. */
function setup(
  options: {
    prepare?: (report: { approved?: readonly string[] | undefined }) => Promise<PrepareResult>
    folders?: string[]
    sessions?: Listed[]
    shells?: string[]
    prepared?: boolean
  } = {}
) {
  let prepared = options.prepared ?? false
  const markPrepared = vi.fn((_env: string, _path: string, now: boolean) => (prepared = now))
  const prepare = vi.fn(
    async (
      _env: string,
      _path: string,
      _worktree: unknown,
      report: { phase(step: 'copying' | 'setup'): void; approved?: readonly string[] | undefined }
    ): Promise<PrepareResult> => {
      report.phase('copying')
      return (await options.prepare?.(report)) ?? { ok: true }
    }
  )
  const again = createPrepareAgain({
    worktrees: {
      rootsOf: () => [WORKTREE],
      isPrepared: () => prepared,
      markPrepared,
      agentWorktreeOf: async () => ({ name: 'a-01', branch: 'minimap/a/01', base: 'main', portBase: 4100 })
    },
    prepare,
    files: fakeWorktreeFiles(options.folders ?? [ENV, WORKTREE]),
    platform: 'posix'
  })
  const activity: WorktreeActivity = {
    sessions: { environmentSessions: async () => options.sessions ?? [] },
    terminals: { isStartingIn: () => false, isResuming: () => false, shellFolders: () => options.shells ?? [] },
    end: async () => 'ended' as const
  }
  const phases: string[] = []
  const run = (
    extra: {
      approved?: readonly string[]
      signal?: AbortSignal
      permitted?: (folder: string) => boolean
      branch?: string
    } = {}
  ) => again.run(ENV, WORKTREE, activity, { phase: (phase) => phases.push(phase), ...extra })
  const held = () => again.held(ENV, WORKTREE, activity)
  return { run, held, prepare, markPrepared, phases }
}

describe('„Vorbereiten“ an einem nicht vorbereiteten Worktree (worktree-management/20)', () => {
  it('bestätigt weder eine fremde Arbeitskopie noch einen gesperrten Aufruf', async () => {
    for (const prepared of [true, false]) {
      const { run, prepare } = setup({ prepared })
      expect(await run({ branch: 'minimap/anderer' })).toEqual({ ok: false, reason: 'unknown' })
      expect(await run({ permitted: () => false })).toEqual({ ok: false, reason: 'denied' })
      expect(prepare).not.toHaveBeenCalled()
    }
  })
  it('führt dieselbe Vorbereitung aus wie beim Anlegen und merkt danach „vorbereitet“', async () => {
    const { run, prepare, markPrepared, phases } = setup()
    expect(await run()).toEqual({ ok: true })
    expect(prepare).toHaveBeenCalledWith(ENV, WORKTREE, expect.objectContaining({ portBase: 4100 }), expect.anything())
    expect(phases).toEqual(['copying'])
    expect(markPrepared).toHaveBeenCalledWith(ENV, WORKTREE, true)
  })

  it('fragt nach nicht zugelassenen Befehlen (Q34); mit `approved` nur die Befehle', async () => {
    const answers: PrepareResult[] = [
      { ok: false, step: 'setup', approval: ['npm ci'], origins: [{ file: 'package-lock.json' }] },
      { ok: true }
    ]
    const { run, prepare, markPrepared } = setup({ prepare: async () => answers.shift()! })
    expect(await run()).toEqual({
      ok: false,
      reason: 'approval',
      commands: ['npm ci'],
      origins: [{ file: 'package-lock.json' }]
    })
    expect(markPrepared).not.toHaveBeenCalled()
    expect(await run({ approved: ['npm ci'] })).toEqual({ ok: true })
    expect(prepare.mock.calls[1]?.[3]).toMatchObject({ approved: ['npm ci'] })
    expect(markPrepared).toHaveBeenCalledWith(ENV, WORKTREE, true)
  })

  it.each<[string, PrepareResult, unknown]>([
    ['abgebrochen beim Kopieren', { ok: false, step: 'copy', cancelled: true }, { ok: false, reason: 'cancelled' }],
    [
      'abgebrochen an einem Befehl',
      { ok: false, step: 'setup', command: 'npm ci', reason: 'cancelled' },
      { ok: false, reason: 'cancelled' }
    ],
    ['Git nannte die ignorierten nicht', { ok: false, step: 'copy', ignored: true }, { ok: false, reason: 'copy' }],
    [
      'Dateien ließen sich nicht kopieren',
      { ok: false, step: 'copy', files: ['.env'] },
      { ok: false, reason: 'copy', files: ['.env'] }
    ],
    [
      'Befehl mit Exit-Code',
      { ok: false, step: 'setup', command: 'npm ci', exitCode: 1 },
      { ok: false, reason: 'setup', command: 'npm ci', exitCode: 1 }
    ],
    [
      'Befehl ohne Ergebnis',
      { ok: false, step: 'setup', command: 'npm ci', reason: 'timeout' },
      { ok: false, reason: 'setup', command: 'npm ci', stopped: 'timeout' }
    ]
  ])('%s: ein Grund aus der geschlossenen Menge, der Zustand bleibt', async (_name, result, answer) => {
    const { run, markPrepared } = setup({ prepare: async () => result })
    expect(await run()).toEqual(answer)
    expect(markPrepared).not.toHaveBeenCalled()
  })

  it('verweigert ohne Vorbereitung: unbekannt, Ordner fehlt, schon vorbereitet', async () => {
    const missing = setup({ folders: [ENV] })
    expect(await missing.run()).toEqual({ ok: false, reason: 'missing' })
    const done = setup({ prepared: true })
    expect(await done.run()).toEqual({ ok: false, reason: 'prepared' })
    const { prepare } = done
    expect(prepare).not.toHaveBeenCalled()
  })

  it('kennt das Fenster den Worktree nicht, `unknown`', async () => {
    const { run } = setup()
    const other = createPrepareAgain({
      worktrees: { rootsOf: () => [], isPrepared: () => false, markPrepared: vi.fn(), agentWorktreeOf: vi.fn() },
      prepare: vi.fn(),
      files: fakeWorktreeFiles('all'),
      platform: 'posix'
    })
    const activity: WorktreeActivity = {
      sessions: { environmentSessions: async () => [] },
      terminals: { isStartingIn: () => false, isResuming: () => false, shellFolders: () => [] },
      end: async () => 'ended' as const
    }
    expect(await other.run(ENV, WORKTREE, activity, { phase: () => {} })).toEqual({ ok: false, reason: 'unknown' })
    expect(await run()).toEqual({ ok: true })
  })

  it('hält eine Session (auch eine freie) oder ein Terminal den Worktree, `held`', async () => {
    const free = setup({ sessions: [{ id: sid('s1'), worktree: WORKTREE, location: 'background', status: 'free' }] })
    expect(await free.run()).toEqual({ ok: false, reason: 'held' })
    const shell = setup({ shells: [`${WORKTREE}/src`] })
    expect(await shell.run()).toEqual({ ok: false, reason: 'held' })
    expect(free.prepare).not.toHaveBeenCalled()
  })

  it('sagt auch für einen vorbereiteten Worktree, ob ihn jemand hält', async () => {
    const free: Listed = { id: sid('b'), worktree: WORKTREE, location: 'background', status: 'free' }
    expect(await setup({ prepared: true, sessions: [free] }).held()).toBe(true)
    expect(await setup({ prepared: true, shells: [WORKTREE] }).held()).toBe(true)
    expect(await setup({ prepared: true }).held()).toBe(false)
  })

  it('läuft für den Worktree schon eine, `busy`', async () => {
    let release: () => void = () => {}
    const { run, prepare } = setup({
      prepare: () => new Promise((resolve) => (release = () => resolve({ ok: true })))
    })
    const first = run()
    await vi.waitFor(() => expect(prepare).toHaveBeenCalled())
    expect(await run()).toEqual({ ok: false, reason: 'busy' })
    release()
    expect(await first).toEqual({ ok: true })
  })
})
