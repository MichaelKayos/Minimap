import { afterEach, describe, expect, it, vi } from 'vitest'
import { routeGit } from '../../../../../src/main/ipc/routes/git'
import { createWindowScopes } from '../../../../../src/main/page/window-scope'
import type { GitFiles } from '../../../../../src/main/ports/git-files'
import type { Page } from '../../../../../src/main/ports/page'
import { git } from '../../../../../src/shared/contract/git'
import { fakeGitCli, gitOutput } from '../../../../fakes/git-cli'
import { routeHarness } from '../../../../support/route-harness'

const scopes = createWindowScopes(vi.fn())
/** Die Umgebung `/repo` mit Git-Ordner; das System darf `\` nehmen. */
const files: GitFiles = {
  kind: async (entry) => (entry.replaceAll('\\', '/') === '/repo/.git' ? 'directory' : undefined),
  readText: async () => undefined
}
const registry = { environmentOf: () => ({ name: 'repo', path: '/repo' }) }
let page: Page
const worktrees = { show: vi.fn(), rootsOf: () => ['/repo.worktrees/a'] }
const shell = { openPath: vi.fn(async (): Promise<string | null> => null) }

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
  routeHarness<Page>((router) => routeGit(router, files, cli, registry, scopes.scopeOf, worktrees, shell)).send(
    git.watchCheckout,
    undefined,
    sender
  )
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
  routeHarness<Page>((router) => routeGit(router, files, cli, registry, scopes.scopeOf, worktrees, shell)).send(
    git.watchCheckout,
    undefined,
    sender
  )
  await vi.waitFor(() => expect(sender.sent).toEqual([['git.checkout', null]]))
  expect(cli.statusCalls).toEqual([])
})

it('watchWorktrees beobachtet die Worktrees der Umgebung des Fensters', () => {
  const sender = pageWith(3)
  page = sender
  routeHarness<Page>((router) =>
    routeGit(router, files, fakeGitCli(), registry, scopes.scopeOf, worktrees, shell)
  ).send(git.watchWorktrees, undefined, sender)
  expect(worktrees.show).toHaveBeenCalledWith('/repo', sender, scopes.scopeOf)
})

describe('openFolder (worktree-management/09)', () => {
  const route = () =>
    routeHarness<Page>((router) => routeGit(router, files, fakeGitCli(), registry, scopes.scopeOf, worktrees, shell))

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
