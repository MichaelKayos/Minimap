import { describe, expect, it, vi } from 'vitest'
import table from '@fixtures/git/stashes.json'
import { routeGitBar } from '@src/main/ipc/plugins/git/routes/git-bar'
import type { GitRun } from '@src/main/ports/git-cli'
import type { GitFiles } from '@src/main/ports/git-files'
import type { WindowConnection as Page } from '@src/main/ports/connection'
import { absolutePath } from '@src/shared/brands'
import { gitBar } from '@src/shared/contract/git-bar'
import { fakeGitCli } from '@tests/fakes/git-cli'
import { routeHarness } from '@tests/support/route-harness'
import { fakePage } from '@tests/fakes/connection'

const [listCase] = table.lists as unknown as [{ run: GitRun; expected: object[] }]
const [trackedCase] = table.files as unknown as [{ run: GitRun }]
const HASH = 'b'.repeat(40)
const files: GitFiles = {
  kind: async (entry) => (entry === '/repo/.git' ? 'directory' : undefined),
  readText: async () => undefined
}
const page = fakePage(1)

function harness(environment: string | null) {
  const cli = fakeGitCli({ stashList: listCase.run, stashFiles: trackedCase.run })
  const registry = {
    environmentOf: vi.fn(() => (environment ? { path: absolutePath(environment), name: 'Repo' } : null))
  }
  const route = routeHarness<Page>((router) =>
    routeGitBar(router, registry, { cli, files, platform: 'posix', readText: async () => undefined })
  )
  return { cli, route }
}

describe('routeGitBar: Stashes (git-integration/10)', () => {
  it('liest Liste und Dateien für die Umgebung des Fensters', async () => {
    const { route } = harness('/repo')
    const list = await route.call(gitBar.stashes, undefined, page)
    expect(list).toMatchObject({ ok: true, stashes: listCase.expected })
    expect(list.ok && list.stashes[0]?.proof).toMatch(/^[a-f0-9]{64}$/)
    const read = await route.call(gitBar.stashFiles, { hash: HASH, untracked: null }, page)
    expect(read.ok && read.files.map(({ path }) => path)).toEqual(['liesmich.md', 'src/karte.ts'])
  })

  it('ohne Umgebung „unknown“, ohne git zu starten', async () => {
    const { cli, route } = harness(null)
    expect(await route.call(gitBar.stashes, undefined, page)).toEqual({ ok: false, reason: 'unknown' })
    expect(await route.call(gitBar.stashFiles, { hash: HASH, untracked: null }, page)).toEqual({
      ok: false,
      reason: 'unknown'
    })
    expect(cli.calls).toEqual([])
  })

  it('weist `stash@{0}` statt Hash schon am Vertrag ab', async () => {
    const { cli, route } = harness('/repo')
    await expect(route.call(gitBar.stashFiles, { hash: 'stash@{0}', untracked: null }, page)).rejects.toThrow()
    await expect(
      route.call(gitBar.diff, { kind: 'stash', index: 0, hash: '--output=x', path: 'a', from: null }, page)
    ).rejects.toThrow()
    expect(cli.calls).toEqual([])
  })
})
