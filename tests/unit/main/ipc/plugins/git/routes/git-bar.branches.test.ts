import { describe, expect, it, vi } from 'vitest'
import { routeGitBar } from '@src/main/ipc/plugins/git/routes/git-bar'
import type { GitFiles } from '@src/main/ports/git-files'
import type { WindowConnection as Page } from '@src/main/ports/connection'
import { absolutePath } from '@src/shared/brands'
import { gitBar } from '@src/shared/contract/git-bar'
import { fakeGitCli, gitOutput } from '@tests/fakes/git-cli'
import { routeHarness } from '@tests/support/route-harness'
import { fakePage } from '@tests/fakes/connection'

const files: GitFiles = {
  kind: async (entry) => (entry === '/repo/.git' ? 'directory' : undefined),
  readText: async () => undefined
}
const page = fakePage(1)

function harness(environment: string | null) {
  const cli = fakeGitCli({
    localBranches: gitOutput('*\x00refs/heads/main\x00origin/main\x00=\x00\x001700000100\x00/repo'),
    remoteBranches: gitOutput(
      'refs/remotes/origin/HEAD\x00refs/remotes/origin/main\x001700000100\x00Ada\x00Init\nrefs/remotes/origin/main\x00\x001700000100\x00Ada\x00Init'
    )
  })
  const registry = {
    environmentOf: vi.fn(() => (environment ? { path: absolutePath(environment), name: 'Repo' } : null))
  }
  const route = routeHarness<Page>((router) =>
    routeGitBar(router, registry, { cli, files, platform: 'posix', readText: async () => undefined })
  )
  return { cli, route }
}

describe('routeGitBar: Branches (git-integration/11)', () => {
  it('liest lokale und Remote-Branches für die Umgebung des Fensters', async () => {
    const { route } = harness('/repo')
    expect(await route.call(gitBar.branches, undefined, page)).toEqual({
      ok: true,
      defaultRemote: 'main',
      local: [
        {
          name: 'main',
          current: true,
          upstream: 'origin/main',
          ahead: 0,
          behind: 0,
          time: 1700000100_000,
          worktree: null
        }
      ],
      remote: [{ name: 'main', time: 1700000100_000, author: 'Ada', subject: 'Init' }]
    })
  })

  it('ohne Umgebung unknown, ohne git zu starten', async () => {
    const { cli, route } = harness(null)
    expect(await route.call(gitBar.branches, undefined, page)).toEqual({ ok: false, reason: 'unknown' })
    expect(cli.calls).toEqual([])
  })
})
