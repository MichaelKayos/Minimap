/**
 * Vertrag `templateVariables.example` (cli-aufrufe/38): die Beispielwerte des Katalogs aus der Umgebung des Fensters,
 * nur lesend; Branch und Basis im Repository, im angehängten Worktree als Worktree, ohne Repository keine.
 */
import { describe, expect, it } from 'vitest'
import { routeTemplateVariables } from '@src/main/ipc/routes/template-variables'
import { readTemplateExample } from '@src/main/sessions/template-example'
import type { WindowConnection } from '@src/main/ports/connection'
import { templateVariables as contract } from '@src/shared/contract/template-variables'
import { Failed } from '@src/shared/failure'
import { fakePage } from '@tests/fakes/connection'
import { fakeGitCli, gitOutput } from '@tests/fakes/git-cli'
import { routeHarness } from '@tests/support/route-harness'

const heads = (...names: string[]) => gitOutput(names.map((name) => `refs/heads/${name}`).join('\n'))
const worktrees = (...paths: string[]) =>
  gitOutput(paths.map((path) => `worktree ${path}\nHEAD abc\nbranch refs/heads/x\n`).join('\n'))
const repo = (list = worktrees('/projekte/nordlicht')) =>
  fakeGitCli({
    currentBranch: gitOutput('feature/passwort\n'),
    listBranches: heads('main', 'feature/passwort'),
    remoteBranches: gitOutput(''),
    listWorktrees: list
  })
const now = new Date(2026, 11, 22, 10)

describe('Beispielwerte des Katalogs der Vorlagenvariablen (cli-aufrufe/38)', () => {
  it('im Repository: Umgebung, Datum, Branch und Basis unter `git`', async () => {
    expect(await readTemplateExample(repo(), '/projekte/nordlicht', 'posix', now)).toEqual({
      environment: { name: 'nordlicht', path: '/projekte/nordlicht' },
      date: '2026-12-22',
      git: { branch: 'feature/passwort', base: 'main' }
    })
  })

  it('im angehängten Worktree: Branch und Basis beim Worktree, sein Name aus dem Ordner', async () => {
    const cli = repo(worktrees('/projekte/nordlicht', '/projekte/nordlicht-passwort'))
    expect(await readTemplateExample(cli, '/projekte/nordlicht-passwort', 'posix', now)).toEqual({
      environment: { name: 'nordlicht-passwort', path: '/projekte/nordlicht-passwort' },
      date: '2026-12-22',
      worktree: { name: 'nordlicht-passwort', branch: 'feature/passwort', base: 'main' }
    })
  })

  it('ohne Repository oder ohne git weder Branch noch Worktree', async () => {
    const example = await readTemplateExample(fakeGitCli(), '/ordner', 'posix', now)
    expect(example).toEqual({ environment: { name: 'ordner', path: '/ordner' }, date: '2026-12-22' })
  })

  it('die Route liest die Umgebung des Fensters, nur lesend; ohne Umgebung `gone`', async () => {
    const entry = { path: '/projekte/nordlicht' } as never
    let environment: unknown = entry
    const registry = { environmentOf: () => environment as never }
    const harness = routeHarness<WindowConnection>((router) =>
      routeTemplateVariables(router, repo(), registry, 'posix')
    )
    const page = fakePage(1)
    expect(contract.example.reads).toBe(true)
    await expect(harness.call(contract.example, undefined, page)).resolves.toMatchObject({
      environment: { name: 'nordlicht' },
      git: { branch: 'feature/passwort', base: 'main' }
    })
    environment = null
    await expect(harness.call(contract.example, undefined, page)).rejects.toBeInstanceOf(Failed)
  })
})
