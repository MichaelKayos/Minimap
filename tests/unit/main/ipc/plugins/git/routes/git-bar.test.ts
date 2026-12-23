import { describe, expect, it, vi } from 'vitest'
import { routeGitBar } from '@src/main/ipc/plugins/git/routes/git-bar'
import type { WindowConnection as Page } from '@src/main/ports/connection'
import type { GitFiles } from '@src/main/ports/git-files'
import { absolutePath } from '@src/shared/brands'
import { gitBar } from '@src/shared/contract/git-bar'
import { fakeGitCli, gitOutput } from '@tests/fakes/git-cli'
import { routeHarness } from '@tests/support/route-harness'
import { fakePage } from '@tests/fakes/connection'

const HASH = 'a'.repeat(40)
const files: GitFiles = {
  kind: async (entry) => (entry === '/repo/.git' ? 'directory' : undefined),
  readText: async () => undefined
}
const page = fakePage(1)

function harness(environment: string | null) {
  const cli = fakeGitCli({
    status: gitOutput(`# branch.oid ${HASH}\0# branch.head main\0`),
    workingFiles: gitOutput(''),
    history: gitOutput(''),
    commitPatch: gitOutput('@@ -1 +1 @@\n-a\n+b\n')
  })
  const registry = {
    environmentOf: vi.fn(() => (environment ? { path: absolutePath(environment), name: 'Repo' } : null))
  }
  const route = routeHarness<Page>((router) =>
    routeGitBar(router, registry, { cli, files, platform: 'posix', readText: async () => undefined })
  )
  return { cli, route }
}

describe('routeGitBar (git/06)', () => {
  it('liest für die Umgebung des Fensters', async () => {
    const { route } = harness('/repo')
    expect(await route.call(gitBar.workingState, undefined, page)).toEqual({
      ok: true,
      head: HASH,
      branch: 'main',
      // Auch ohne vorgemerkte Dateien braucht Amend den bestätigten Elternstand.
      review: {
        head: HASH,
        branch: 'main',
        location: expect.stringMatching(/^[a-f0-9]{64}$/),
        stamp: 'e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855'
      },
      upstream: null,
      changes: []
    })
    expect(await route.call(gitBar.history, {}, page)).toEqual({ ok: true, line: [], more: false })
    expect(await route.call(gitBar.diff, { kind: 'commit', hash: HASH, path: 'a.txt', from: null }, page)).toEqual({
      ok: true,
      patch: '@@ -1 +1 @@\n-a\n+b\n',
      truncated: false
    })
    expect(await route.call(gitBar.syncInfo, undefined, page)).toEqual({
      ok: true,
      fetchedAt: null,
      remotes: []
    })
  })

  it('ohne Umgebung „unknown“, ohne git zu starten', async () => {
    const { cli, route } = harness(null)
    expect(await route.call(gitBar.workingState, undefined, page)).toEqual({ ok: false, reason: 'unknown' })
    expect(await route.call(gitBar.history, { count: 10 }, page)).toEqual({ ok: false, reason: 'unknown' })
    expect(await route.call(gitBar.commit, { hash: HASH }, page)).toEqual({ ok: false, reason: 'unknown' })
    expect(await route.call(gitBar.diff, { kind: 'staged', path: 'a', from: null }, page)).toEqual({
      ok: false,
      reason: 'unknown'
    })
    expect(cli.calls).toEqual([])
    expect(cli.statusCalls).toEqual([])
  })

  it('weist einen Namen statt Hash schon am Vertrag ab', async () => {
    const { cli, route } = harness('/repo')
    await expect(route.call(gitBar.commit, { hash: '--output=x' }, page)).rejects.toThrow()
    expect(cli.calls).toEqual([])
  })
})
