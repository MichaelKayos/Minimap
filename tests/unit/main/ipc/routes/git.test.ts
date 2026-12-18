import { absolutePath, type AbsolutePath, type EntryPath } from '@src/shared/brands'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { createBranchWatch, createCheckoutWatch } from '@src/main/git'
import { holdsIn, type WorktreeActivity } from '@src/main/git/worktree-holds'
import { stop } from './git-stop'
import { blocked } from '@src/shared/git/worktree-holds'
import { routeGit } from '@src/main/ipc/routes/git'
import { createWindowScopes } from '@src/main/page/window-scope'
import type { GitFiles } from '@src/main/ports/git-files'
import type { Page } from '@src/main/ports/page'
import { git } from '@src/shared/contract/git'
import type { PrepareResult } from '@src/shared/git/worktree-preparation'
import { fakeGitCli, gitOutput } from '@tests/fakes/git-cli'
import { routeHarness } from '@tests/support/route-harness'
import { aid, sid } from '@tests/fakes/session-id'

const scopes = createWindowScopes(vi.fn())
/** Die Umgebung `/repo` mit Git-Ordner; das System darf `\` nehmen. */
const files: GitFiles = {
  kind: async (entry) =>
    ['/repo/.git', '/repo.worktrees/a'].includes(entry.replaceAll('\\', '/')) ? 'directory' : undefined,
  readText: async () => undefined
}
const registry = { environmentOf: () => ({ name: 'repo', path: absolutePath('/repo') }) }
let page: Page
const worktrees = {
  show: vi.fn(),
  rootsOf: () => ['/repo.worktrees/a'],
  details: vi.fn(async () => ({ ok: false as const, reason: 'git' as const })),
  announceNextLook: vi.fn(),
  commitContent: async () => ({ ok: false as const, reason: 'git' as const }),
  diff: async () => ({ ok: false as const, reason: 'git' as const }),
  fileIn: async (_environment: string, path: string, file: string) =>
    path === '/repo.worktrees/a' && !file.includes('..') ? `${path}/${file}` : undefined,
  fileForPreview: async (_environment: string, path: string, file: string) =>
    path === '/repo.worktrees/a' && !file.includes('..') ? `${path}/${file}` : undefined,
  cleanUpPreview: vi.fn(async () => ({ ok: false as const, reason: 'unknown' as const })),
  cleanUp: vi.fn(
    async (environment: string, path: string, activity: WorktreeActivity, _confirmed?: readonly string[]) =>
      blocked(await holdsIn(environment, activity, 'posix')(path))
        ? { ok: false as const, reason: 'running' as const }
        : { ok: true as const }
  ),
  removeWorktree: vi.fn(
    async (environment: string, path: string, activity: WorktreeActivity, _confirmed?: readonly string[]) =>
      blocked(await holdsIn(environment, activity, 'posix')(path))
        ? { ok: false as const, reason: 'running' as const }
        : { ok: false as const, reason: 'remove-refused' as const, gitMessage: 'fatal: nein' }
  ),
  deleteKeptBranch: vi.fn(async () => ({ ok: false as const, reason: 'refused' as const, gitMessage: 'error: nein' })),
  discardIncomplete: vi.fn(async () => ({ ok: true as const })),
  removeEntriesPreview: vi.fn(async () => ({ ok: true as const, entries: [] })),
  removeEntries: vi.fn(async () => ({ ok: true as const })),
  // „Vorbereiten“ (worktree-management/20): nicht vorbereitet; die Vorbereitung wartet auf „Abbrechen“.
  isPrepared: vi.fn(() => false),
  markPrepared: vi.fn(),
  agentWorktreeOf: vi.fn(async () => ({ name: 'a', branch: 'minimap/a', base: 'main' })),
  prepare: vi.fn(
    async (
      _environment: string,
      _path: string,
      _worktree: unknown,
      report: { phase(step: 'copying' | 'setup'): void; signal?: AbortSignal | undefined }
    ): Promise<PrepareResult> => {
      report.phase('copying')
      await new Promise((resolve) => report.signal?.addEventListener('abort', resolve))
      return { ok: false, step: 'copy', cancelled: true }
    }
  )
}
const shell = { openPath: vi.fn(async (): Promise<string | null> => null) }
/** Die Zustimmungen zur Vorbereitung (worktree-management/19). */
const approvals = {
  commandsOf: vi.fn((_folder: string): string[] | undefined => ['npm ci']),
  revoke: vi.fn((_folder: string) => true)
}
/** Starts und Fortsetzen, die die Terminals gerade kennen. */
const terminals = {
  isStartingIn: vi.fn((_folder: string) => false),
  isResuming: vi.fn((_sessionId: string) => false),
  shellFolders: vi.fn((): readonly string[] => [])
}
/** Die Sessions der Umgebung: eine beendete im Worktree `a`, eine laufende im Worktree `b`. */
const sessions = {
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

/** Je Test ein eigener Zusammenbau der Wächter, wie `compose` ihn baut (architecture/99). */
function routeWith(
  router: Parameters<typeof routeGit>[0],
  cli: ReturnType<typeof fakeGitCli>,
  routeRegistry: Parameters<typeof routeGit>[3] = registry,
  setupAllowed?: (root: string, folder: string, provider?: string) => boolean
) {
  const checkouts = createCheckoutWatch()
  return routeGit(router, files, cli, routeRegistry, scopes.scopeOf, createBranchWatch(checkouts), checkouts, {
    worktrees,
    ...(setupAllowed ? { setupAllowed } : {}),
    platform: 'posix',
    shell,
    sessions,
    terminals,
    stop,
    approvals,
    previews
  })
}

/** Die Vorschau je Fenster: Was sie zeigt, merkt `shownPreviews`; `stillCurrent` sagt, ob die Anfrage noch gilt. */
const shownPreviews: unknown[][] = []
let stillCurrent = true
const previews = {
  showPreview: vi.fn((...args: unknown[]) => void shownPreviews.push(args)),
  begin: vi.fn(() => () => stillCurrent)
}

afterEach(() => scopes.endScopeOf(page))

function pageWith(id: number): Page & { sent: unknown[][] } {
  const sent: unknown[][] = []
  return {
    id,
    sent,
    send: (...args) => sent.push(args),
    isDestroyed: () => false,
    isCrashed: () => false,
    isLoading: () => false
  }
}

it('watchCheckout meldet den Zustand des Checkouts nach dem Vertrag (ADR 0017)', async () => {
  const cli = fakeGitCli({
    version: gitOutput('git version 2.48.1\n'),
    status: gitOutput('# branch.oid abc\0# branch.head main\0# branch.upstream origin/main\0# branch.ab +1 -0\0? neu\0')
  })
  const sender = pageWith(1)
  page = sender
  routeHarness<Page>((router) => routeWith(router, cli)).send(git.watchCheckout, undefined, sender)
  await vi.waitFor(() =>
    expect(sender.sent).toContainEqual([
      'git.checkout',
      { changes: 1, conflicts: 0, ahead: 1, behind: 0, operation: null }
    ])
  )
  expect(cli.statusCalls).toEqual(['/repo'])
})

it('ohne git meldet watchCheckout nichts und startet kein status', async () => {
  const cli = fakeGitCli()
  const sender = pageWith(2)
  page = sender
  routeHarness<Page>((router) => routeWith(router, cli)).send(git.watchCheckout, undefined, sender)
  await vi.waitFor(() => expect(sender.sent).toEqual([['git.checkout', null]]))
  expect(cli.statusCalls).toEqual([])
})

it('watchWorktrees beobachtet die Worktrees der Umgebung des Fensters', () => {
  const sender = pageWith(3)
  page = sender
  routeHarness<Page>((router) => routeWith(router, fakeGitCli())).send(git.watchWorktrees, undefined, sender)
  expect(worktrees.show).toHaveBeenCalledWith('/repo', sender, scopes.scopeOf)
})

describe('openFolder (worktree-management/09)', () => {
  const route = () => routeHarness<Page>((router) => routeWith(router, fakeGitCli()))

  it('öffnet einen Worktree und den Hauptordner der Umgebung im Dateimanager', async () => {
    page = pageWith(10)
    shell.openPath.mockClear()
    expect(await route().call(git.openFolder, { path: '/repo.worktrees/a' }, page)).toEqual({ ok: true })
    expect(await route().call(git.openFolder, { path: '/repo' }, page)).toEqual({ ok: true })
    expect(shell.openPath.mock.calls).toEqual([['/repo.worktrees/a'], ['/repo']])
  })

  it('öffnet keinen fremden Pfad', async () => {
    page = pageWith(11)
    shell.openPath.mockClear()
    expect(await route().call(git.openFolder, { path: '/etc' }, page)).toEqual({ ok: false, reason: 'unknown' })
    expect(shell.openPath).not.toHaveBeenCalled()
  })

  it('scheitert das System, sagt es das', async () => {
    page = pageWith(12)
    shell.openPath.mockResolvedValueOnce('kaputt')
    expect(await route().call(git.openFolder, { path: '/repo' }, page)).toEqual({ ok: false, reason: 'failed' })
  })
})

describe('Ansicht eines Worktrees (worktree-management/16)', () => {
  const route = () => routeHarness<Page>((router) => routeWith(router, fakeGitCli()))

  it('worktreeDetails fragt für die Umgebung des Fensters, auch den Hauptordner', async () => {
    page = pageWith(13)
    worktrees.details.mockClear()
    expect(await route().call(git.worktreeDetails, { path: '/repo.worktrees/a' }, page)).toEqual({
      ok: false,
      reason: 'git'
    })
    await route().call(git.worktreeDetails, { path: null }, page)
    expect(worktrees.details.mock.calls).toEqual([
      ['/repo', '/repo.worktrees/a'],
      ['/repo', null]
    ])
  })

  it('openWorktreeFile öffnet nur eine Datei in einem bekannten Worktree mit dem Programm des Systems', async () => {
    page = pageWith(14)
    shell.openPath.mockClear()
    const open = (path: string, file: string) => route().call(git.openWorktreeFile, { path, file }, page)
    expect(await open('/repo.worktrees/a', 'src/a b.ts')).toEqual({ ok: true })
    expect(await open('/etc', 'passwd')).toEqual({ ok: false, reason: 'unknown' })
    expect(await open('/repo.worktrees/a', '../x')).toEqual({ ok: false, reason: 'unknown' })
    expect(shell.openPath.mock.calls).toEqual([['/repo.worktrees/a/src/a b.ts']])
    shell.openPath.mockResolvedValueOnce('kaputt')
    expect(await open('/repo.worktrees/a', 'b.ts')).toEqual({ ok: false, reason: 'failed' })
  })

  it('showWorktreeFile zeigt Programmcode eines bekannten Worktrees nur lesend in der Vorschau, startet nichts', async () => {
    page = pageWith(15)
    shell.openPath.mockClear()
    shownPreviews.length = 0
    const show = (path: string, file: string) =>
      route().call(git.showWorktreeFile, { slot: 'p1', path, file: file as EntryPath }, page)
    expect(await show('/repo.worktrees/a', 'src/main.ts')).toEqual({ kind: 'shown' })
    expect(shownPreviews).toEqual([['/repo.worktrees/a', 'p1', 'src/main.ts', page]])
    expect(await show('/etc', 'passwd')).toEqual({ kind: 'unknown' })
    expect(await show('/repo.worktrees/a', '../x.ts')).toEqual({ kind: 'unknown' })
    stillCurrent = false
    expect(await show('/repo.worktrees/a', 'b.ts')).toEqual({ kind: 'stale' })
    stillCurrent = true
    expect(shownPreviews).toHaveLength(1)
    expect(shell.openPath).not.toHaveBeenCalled()
  })
})

describe('Aufräumen und Eintrag entfernen (worktree-management/11)', () => {
  const route = (environmentOf: () => { name: string; path: AbsolutePath } | null = registry.environmentOf) =>
    routeHarness<Page>((router) => routeWith(router, fakeGitCli(), { environmentOf }))

  it('fragt frisch nach laufenden Sessions im Worktree, auch archivierten', async () => {
    page = pageWith(20)
    expect(await route().call(git.cleanUp, { path: '/repo.worktrees/a' }, page)).toEqual({ ok: true })
    expect(await route().call(git.cleanUp, { path: '/repo.worktrees/b' }, page)).toEqual({
      ok: false,
      reason: 'running'
    })
    expect(sessions.environmentSessions).toHaveBeenCalledWith('/repo', { fresh: true })
    expect(worktrees.cleanUp.mock.calls.map(([environment, path]) => [environment, path])).toEqual([
      ['/repo', '/repo.worktrees/a'],
      ['/repo', '/repo.worktrees/b']
    ])
  })

  it('eine Session, die im Worktree gerade startet oder fortgesetzt wird, läuft auch', async () => {
    page = pageWith(22)
    terminals.isStartingIn.mockImplementationOnce((folder) => folder === '/repo.worktrees/a')
    expect(await route().call(git.cleanUp, { path: '/repo.worktrees/a' }, page)).toEqual({
      ok: false,
      reason: 'running'
    })
    terminals.isResuming.mockImplementation((sessionId) => sessionId === '1')
    expect(await route().call(git.cleanUp, { path: '/repo.worktrees/a' }, page)).toEqual({
      ok: false,
      reason: 'running'
    })
    terminals.isResuming.mockImplementation(() => false)
    expect(await route().call(git.cleanUp, { path: '/repo.worktrees/a' }, page)).toEqual({ ok: true })
  })

  it('eine offene Shell im Worktree zählt als „läuft“ (worktree-management/22)', async () => {
    page = pageWith(23)
    terminals.shellFolders.mockReturnValueOnce(['/repo.worktrees/a'])
    expect(await route().call(git.cleanUp, { path: '/repo.worktrees/a' }, page)).toEqual({
      ok: false,
      reason: 'running'
    })
  })

  it('ohne Umgebung im Fenster geschieht nichts', async () => {
    page = pageWith(21)
    worktrees.cleanUp.mockClear()
    worktrees.removeEntries.mockClear()
    const outside = route(() => null)
    expect(await outside.call(git.cleanUp, { path: '/repo.worktrees/a' }, page)).toEqual({
      ok: false,
      reason: 'unknown'
    })
    expect(await outside.call(git.removeEntries, { paths: ['/repo.worktrees/x'] }, page)).toEqual({
      ok: false,
      reason: 'unknown'
    })
    expect(await outside.call(git.cleanUpPreview, { path: '/repo.worktrees/a' }, page)).toEqual({
      ok: false,
      reason: 'unknown'
    })
    expect(await outside.call(git.removeEntriesPreview, undefined, page)).toEqual({ ok: false, reason: 'unknown' })
    expect(worktrees.cleanUp).not.toHaveBeenCalled()
    expect(worktrees.removeEntries).not.toHaveBeenCalled()
  })

  it('reicht die bestätigten freien Sessions weiter; beendet wird über das Beenden aus `quit` (Q38)', async () => {
    page = pageWith(24)
    worktrees.cleanUp.mockClear()
    await route().call(git.cleanUp, { path: '/repo.worktrees/a', end: [sid('1')] }, page)
    const [, , activity, confirmed] = worktrees.cleanUp.mock.calls[0]!
    expect(confirmed).toEqual([sid('1')])
    expect(await activity.end(sid('1'))).toBe('ended')
    expect(stop.cli.stop).toHaveBeenCalledWith(aid('1234abcd'))
  })

  it("„Branch löschen …“ nur in der Umgebung des Fensters, mit Git's Zeile zurück", async () => {
    page = pageWith(25)
    expect(await route().call(git.deleteKeptBranch, { branch: 'minimap/x' }, page)).toEqual({
      ok: false,
      reason: 'refused',
      gitMessage: 'error: nein'
    })
    expect(worktrees.deleteKeptBranch).toHaveBeenCalledWith('/repo', 'minimap/x')
    worktrees.deleteKeptBranch.mockClear()
    expect(await route(() => null).call(git.deleteKeptBranch, { branch: 'minimap/x' }, page)).toEqual({
      ok: false,
      reason: 'unknown'
    })
    expect(worktrees.deleteKeptBranch).not.toHaveBeenCalled()
  })

  it("„Worktree entfernen …“ (worktree-management/17): frisch nach laufenden Sessions gefragt, mit Git's Zeile zurück", async () => {
    page = pageWith(23)
    expect(await route().call(git.removeWorktree, { path: '/repo.worktrees/a' }, page)).toEqual({
      ok: false,
      reason: 'remove-refused',
      gitMessage: 'fatal: nein'
    })
    expect(await route().call(git.removeWorktree, { path: '/repo.worktrees/b' }, page)).toEqual({
      ok: false,
      reason: 'running'
    })
    worktrees.removeWorktree.mockClear()
    expect(await route(() => null).call(git.removeWorktree, { path: '/repo.worktrees/a' }, page)).toEqual({
      ok: false,
      reason: 'unknown'
    })
    expect(worktrees.removeWorktree).not.toHaveBeenCalled()
  })

  it('verwirft den halb angelegten Worktree nur in der Umgebung des Fensters (Q42)', async () => {
    page = pageWith(23)
    expect(await route().call(git.discardIncomplete, { path: '/repo.worktrees/a' }, page)).toEqual({ ok: true })
    expect(worktrees.discardIncomplete).toHaveBeenLastCalledWith(
      '/repo',
      '/repo.worktrees/a',
      expect.objectContaining({ sessions: expect.anything() })
    )
    worktrees.discardIncomplete.mockClear()
    expect(await route(() => null).call(git.discardIncomplete, { path: '/repo.worktrees/a' }, page)).toEqual({
      ok: false,
      reason: 'unknown'
    })
    expect(worktrees.discardIncomplete).not.toHaveBeenCalled()
  })

  it('reicht die bestätigten Einträge an die Umgebung des Fensters', async () => {
    page = pageWith(22)
    expect(await route().call(git.removeEntries, { paths: ['/repo.worktrees/x'] }, page)).toEqual({ ok: true })
    expect(worktrees.removeEntries).toHaveBeenLastCalledWith('/repo', ['/repo.worktrees/x'])
  })

  it('nennt und entzieht die Zustimmung zur Vorbereitung nur für die Umgebung des Fensters (worktree-management/19)', async () => {
    page = pageWith(24)
    expect(await route().call(git.setupApproval, undefined, page)).toEqual({ commands: ['npm ci'] })
    expect(approvals.commandsOf).toHaveBeenLastCalledWith('/repo')
    expect(await route().call(git.revokeSetupApproval, undefined, page)).toEqual({ ok: true })
    expect(approvals.revoke).toHaveBeenLastCalledWith('/repo')
    approvals.revoke.mockClear()
    expect(await route(() => null).call(git.setupApproval, undefined, page)).toEqual({})
    expect(await route(() => null).call(git.revokeSetupApproval, undefined, page)).toEqual({ ok: false })
    expect(approvals.revoke).not.toHaveBeenCalled()
  })
})

describe('„Vorbereiten“ (worktree-management/20)', () => {
  const route = () => routeHarness<Page>((router) => routeWith(router, fakeGitCli()))

  it('prüft beim erneuten Vorbereiten Anbieter, Ordner und Branch', async () => {
    page = pageWith(33)
    const allowed = vi.fn(() => false)
    const harness = routeHarness<Page>((router) => routeWith(router, fakeGitCli(), registry, allowed))
    const path = '/repo.worktrees/a'
    const chat = { providerId: 'claude', branch: 'minimap/a' }
    const input = { path, requestId: 11, chat, approved: ['npm ci'] }
    worktrees.prepare.mockClear()
    expect(await harness.call(git.prepareWorktree, input, page)).toEqual({ ok: false, reason: 'denied' })
    expect(allowed).toHaveBeenCalledWith('/repo', path, 'claude')
    allowed.mockReturnValue(true)
    expect(await harness.call(git.prepareWorktree, { ...input, chat: { ...chat, branch: 'other' } }, page)).toEqual({
      ok: false,
      reason: 'unknown'
    })
    expect(worktrees.prepare).not.toHaveBeenCalled()
  })
  it('eine laufende Vorbereitung hält den Worktree: Aufräumen und Entfernen warten, nicht neben ihr', async () => {
    const sender = pageWith(32)
    page = sender
    const harness = route()
    const running = harness.call(git.prepareWorktree, { path: '/repo.worktrees/a', requestId: 9 }, sender)
    await vi.waitFor(() => expect(sender.sent).toContainEqual(['git.preparation', { requestId: 9, phase: 'copying' }]))
    expect(await harness.call(git.cleanUp, { path: '/repo.worktrees/a' }, sender)).toEqual({
      ok: false,
      reason: 'running'
    })
    expect(await harness.call(git.removeWorktree, { path: '/repo.worktrees/a' }, sender)).toMatchObject({
      ok: false,
      reason: 'running'
    })
    await harness.call(git.cancelPreparation, { requestId: 9 }, sender)
    await running
    expect(await harness.call(git.cleanUp, { path: '/repo.worktrees/a' }, sender)).toEqual({ ok: true })
  })

  it('meldet den Schritt mit der requestId und bricht mit „Abbrechen“ genau diese ab', async () => {
    const sender = pageWith(30)
    page = sender
    const harness = route()
    const running = harness.call(git.prepareWorktree, { path: '/repo.worktrees/a', requestId: 7 }, sender)
    await vi.waitFor(() => expect(sender.sent).toContainEqual(['git.preparation', { requestId: 7, phase: 'copying' }]))
    await harness.call(git.cancelPreparation, { requestId: 8 }, sender)
    await harness.call(git.cancelPreparation, { requestId: 7 }, sender)
    expect(await running).toEqual({ ok: false, reason: 'cancelled' })
    expect(worktrees.markPrepared).not.toHaveBeenCalled()
  })

  it('ohne Umgebung im Fenster und für einen fremden Pfad: `unknown`, ohne Vorbereitung', async () => {
    page = pageWith(31)
    worktrees.prepare.mockClear()
    expect(
      await routeHarness<Page>((router) => routeWith(router, fakeGitCli(), { environmentOf: () => null })).call(
        git.prepareWorktree,
        { path: '/repo.worktrees/a', requestId: 1 },
        page
      )
    ).toEqual({ ok: false, reason: 'unknown' })
    expect(await route().call(git.prepareWorktree, { path: '/anderswo', requestId: 2 }, page)).toEqual({
      ok: false,
      reason: 'unknown'
    })
    expect(worktrees.prepare).not.toHaveBeenCalled()
  })

  it('Rückfrage nach den Befehlen (Q34) über den Vertrag; mit `approved` danach fertig', async () => {
    const sender = pageWith(32)
    page = sender
    const harness = route()
    worktrees.prepare.mockImplementationOnce(async () => ({
      ok: false,
      step: 'setup',
      approval: ['npm ci'],
      origins: [{ file: 'package-lock.json', command: 'npm ci' }]
    }))
    expect(await harness.call(git.prepareWorktree, { path: '/repo.worktrees/a', requestId: 4 }, sender)).toEqual({
      ok: false,
      reason: 'approval',
      commands: ['npm ci'],
      origins: [{ file: 'package-lock.json', command: 'npm ci' }]
    })
    worktrees.prepare.mockImplementationOnce(async () => ({ ok: true }))
    expect(
      await harness.call(git.prepareWorktree, { path: '/repo.worktrees/a', requestId: 5, approved: ['npm ci'] }, sender)
    ).toEqual({ ok: true })
    expect(worktrees.prepare.mock.lastCall?.[3]).toMatchObject({ approved: ['npm ci'] })
    expect(worktrees.markPrepared).toHaveBeenCalledWith('/repo', '/repo.worktrees/a', true)
  })
})
