import { describe, it, expect, vi } from 'vitest'
import type { WindowConnection as Page } from '@src/main/ports/connection'
import type { GitWorktrees, PrepareAgain } from '@src/main/ports/git-worktrees'
import { chatWorktrees } from '@src/main/remote-control'
import type { WorktreeForm } from '@src/shared/new-session'
import { fakePage } from '@tests/fakes/connection'
import { dependencies, folder, pageId, releaseNewSessionsOf } from '@tests/unit/main/sessions/new-session-fakes'

describe('Neuer Worktree für einen Start vom Handy (remote-control/10)', () => {
  function prepared() {
    const sender = { ...fakePage(pageId()), isClosed: () => false } as Page
    const fakes = dependencies(vi.fn())
    const expected = { path: folder + '/tree', branch: 'minimap/session-a' }
    const names = { ...expected, name: 'tree' }
    const create = vi.fn(async () => ({ ...expected, base: 'main' }))
    const form = async () => ({ bases: ['main'], base: 'main', dirty: false, short: 'a', names }) as WorktreeForm
    const worktrees = { ...fakes.worktrees, create, form }
    const chatAllowed = vi.fn(() => true)
    const start = { providerId: 'claude', page: sender, current: () => true }
    const needsApproval = vi.fn(async () => false)
    const again = vi.fn<PrepareAgain['run']>(async () => ({ ok: true }))
    const held = vi.fn(async () => false)
    const prepareAgain = { isPreparing: () => false, held, run: again }
    /** Der Stand des Worktrees, wie Git ihn nennt. */
    const tree = { ok: true as const, head: 'a1', ahead: 0, commits: [], files: [], fileCount: 0, uncommitted: [] }
    const details = vi.fn<GitWorktrees['details']>(async () => tree)
    const trees = chatWorktrees(
      { ...fakes, worktrees, chatAllowed },
      { needsApproval, details, prepareAgain, activity: {} as never }
    )
    return { sender, worktrees, create, chatAllowed, expected, start, needsApproval, again, held, tree, details, trees }
  }

  it('legt den Ordner mit den freien Namen an und bereitet ihn vor', async () => {
    const { trees, start, create, expected, worktrees, sender } = prepared()
    expect(await trees.available(folder)).toBe(true)
    expect(await trees.create(folder, start)).toEqual(expected)
    expect(create).toHaveBeenCalledWith(folder, expect.objectContaining({ base: 'main', expected }), expect.anything())
    expect(worktrees.prepare).toHaveBeenCalledOnce()
    releaseNewSessionsOf(sender)
  })

  it.each([true, false])('checkt den Branch eines Pull Requests aus, hier schon vorhanden: %s', async (existing) => {
    const { trees, start, create, expected, sender } = prepared()
    const pull = { branch: 'csv', head: 'c0ffee', ...(existing && { existing }) }
    expect(await trees.create(folder, { ...start, pull })).toEqual({ path: expected.path, branch: 'csv' })
    expect(create).toHaveBeenCalledWith(
      folder,
      expect.objectContaining({ base: 'c0ffee', pullRequestBranch: 'csv', existingBranch: existing }),
      expect.anything()
    )
    releaseNewSessionsOf(sender)
  })

  it('stimmt Einrichtungsbefehlen nie zu und nennt den Branch, der bleibt', async () => {
    const { trees, start, expected, worktrees, sender } = prepared()
    const prepare = vi.mocked(worktrees.prepare)
    prepare.mockResolvedValueOnce({ ok: false, step: 'setup', approval: ['npm ci'] })
    expect(await trees.create(folder, start)).toEqual({ reason: 'setup', branch: expected.branch })
    expect(prepare.mock.calls.map(([, , , report]) => report.approved)).toEqual([undefined])
    releaseNewSessionsOf(sender)
  })

  it('legt nichts an, wenn die fehlende Zustimmung schon feststeht', async () => {
    const { trees, start, create, needsApproval, worktrees, expected, sender } = prepared()
    needsApproval.mockResolvedValue(true)
    expect(await trees.create(folder, start)).toEqual({ reason: 'setup' })
    expect(create).not.toHaveBeenCalled()
    // Mit offenen Änderungen im Hauptordner kann der neue Worktree andere Befehle nennen.
    const form = await worktrees.form()
    worktrees.form = async () => ({ ...form, dirty: true })
    expect(await trees.create(folder, start)).toEqual(expected)
    releaseNewSessionsOf(sender)
  })

  it('nutzt den Worktree eines Versuchs ohne Zustimmung weiter, statt noch einen anzulegen', async () => {
    const { trees, start, create, again, expected, worktrees, sender } = prepared()
    vi.mocked(worktrees.prepare).mockResolvedValueOnce({ ok: false, step: 'setup', approval: ['npm ci'] })
    await trees.create(folder, start)
    again.mockResolvedValueOnce({ ok: false, reason: 'approval', commands: ['npm ci'] })
    expect(await trees.create(folder, start)).toEqual({ reason: 'setup', branch: expected.branch })
    expect(await trees.create(folder, start)).toEqual(expected)
    expect(create).toHaveBeenCalledOnce()
    const [root, path, , report] = again.mock.calls[0]!
    expect([root, path, report.branch, report.approved]).toEqual([folder, expected.path, expected.branch, undefined])
    // Vergeben: Der nächste Start bekommt wieder einen eigenen.
    await trees.create(folder, start)
    expect(create).toHaveBeenCalledTimes(2)
    releaseNewSessionsOf(sender)
  })

  it.each(['missing', 'unknown', 'held'] as const)(
    'legt neu an, wenn der frühere Worktree nicht taugt: %s',
    async (reason) => {
      const { trees, start, create, again, expected, worktrees, sender } = prepared()
      vi.mocked(worktrees.prepare).mockResolvedValueOnce({ ok: false, step: 'setup', approval: ['npm ci'] })
      await trees.create(folder, start)
      again.mockResolvedValueOnce({ ok: false, reason })
      expect(await trees.create(folder, start)).toEqual(expected)
      expect(create).toHaveBeenCalledTimes(2)
      releaseNewSessionsOf(sender)
    }
  )

  it.each<[string, (parts: ReturnType<typeof prepared>) => unknown]>([
    [
      'Dateien geändert sind',
      ({ details, tree }) => {
        const file = { path: 'a.ts', from: null, change: 'modified', staging: 'unstaged' } as const
        details.mockResolvedValue({ ...tree, uncommitted: [file] })
      }
    ],
    ['ein neuer Commit darin steht', ({ details, tree }) => details.mockResolvedValue({ ...tree, head: 'b2' })],
    ['Git nichts Lesbares sagt', ({ details, tree }) => details.mockResolvedValue({ ...tree, uncommitted: null })],
    ['Git ihn nicht mehr kennt', ({ details }) => details.mockResolvedValue({ ok: false, reason: 'unknown' })],
    ['jemand darin arbeitet', ({ held }) => held.mockResolvedValue(true)]
  ])('fasst den früheren Worktree nicht an, wenn %s, sondern legt neu an', async (_name, change) => {
    const parts = prepared()
    const { trees, start, create, again, expected, worktrees, sender } = parts
    vi.mocked(worktrees.prepare).mockResolvedValueOnce({ ok: false, step: 'setup', approval: ['npm ci'] })
    await trees.create(folder, start)
    // Am Rechner vorbereitet, dann benutzt.
    again.mockResolvedValue({ ok: false, reason: 'prepared' })
    change(parts)
    expect(await trees.create(folder, start)).toEqual(expected)
    expect(create).toHaveBeenCalledTimes(2)
    expect(again).not.toHaveBeenCalled()
    releaseNewSessionsOf(sender)
  })

  it('legt ohne Vertrauen, ohne Recht und ohne Git nichts an', async () => {
    const { trees, start, create, chatAllowed, worktrees } = prepared()
    expect(await trees.create(folder, { ...start, current: () => false })).toEqual({ reason: 'worktree' })
    chatAllowed.mockReturnValue(false)
    expect(await trees.create(folder, start)).toEqual({ reason: 'worktree' })
    worktrees.form = async () => ({ bases: [], dirty: false, short: 'a', unavailable: 'no-git' }) as never
    expect(await trees.available(folder)).toBe(false)
    expect(await trees.create(folder, start)).toEqual({ reason: 'worktree' })
    expect(create).not.toHaveBeenCalled()
  })
})
