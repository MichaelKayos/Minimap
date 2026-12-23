/**
 * `readCheckoutState` für `api.git.state` (architecture/132) mit Ersatz für `GitCli` und Dateien: jeder Grund der
 * geschlossenen Menge, und ein Zwischenstand geht nicht hinaus. Gegen echtes Git: `./checkout-state.real-git.test.ts`.
 */
import path from 'node:path'
import { describe, expect, it } from 'vitest'
import { readCheckoutState } from '@src/main/git/checkout-state'
import type { GitFacts } from '@src/shared/git/git-location'
import { fakeGitCli, gitOutput } from '@tests/fakes/git-cli'

const paths = path.posix
const HEAD = 'a'.repeat(40)
const version = gitOutput('git version 2.45.0\n')

/** Kopfzeilen und Einträge von `git status --porcelain=v2 --branch -z`. */
const status = (branch: string, ...records: string[]) =>
  gitOutput([`# branch.oid ${HEAD}`, `# branch.head ${branch}`, ...records, ''].join('\0'))

/** `/repo` mit dem Worktree `/wt/a` (Name `a`); `extra` legt weitere Dateien an. */
function filesOf(extra: Record<string, string | undefined> = {}): GitFacts {
  const table: Record<string, string | undefined> = {
    '/repo': undefined,
    '/repo/.git': undefined,
    '/repo/.git/worktrees/a/gitdir': '/wt/a/.git\n',
    '/repo/.git/worktrees/a/commondir': '../..\n',
    '/wt/a': undefined,
    '/wt/a/.git': 'gitdir: /repo/.git/worktrees/a\n',
    ...extra
  }
  return {
    kind: async (entry) => (entry in table ? (table[entry] === undefined ? 'directory' : 'file') : undefined),
    readText: async (entry) => table[entry]
  }
}

const read = (checkout: string | undefined, cli = fakeGitCli({ version, status: status('main') }), files = filesOf()) =>
  readCheckoutState('/repo', checkout, { cli, files }, paths)

describe('readCheckoutState', () => {
  it('liest Branch, HEAD, Zustand und Upstream mit den Wörtern von git.*', async () => {
    const cli = fakeGitCli({
      version,
      status: status('main', '# branch.ab +2 -0', '1 .M N... 100644 100644 100644 x y a.txt')
    })
    expect(await read(undefined, cli)).toEqual({
      value: { checkout: '', branch: 'main', head: HEAD, status: 'changes', upstream: 'ahead' }
    })
    expect(cli.statusCalls).toEqual(['/repo'])
  })

  it('ein verknüpfter Worktree über seine Kennung, gelesen in seinem Ordner', async () => {
    const cli = fakeGitCli({ version, status: (folder) => status(folder === '/wt/a' ? 'minimap/a' : 'main') })
    expect(await read('a', cli)).toEqual({
      value: { checkout: 'a', branch: 'minimap/a', head: HEAD, status: 'clean', upstream: 'none' }
    })
    expect(cli.statusCalls).toEqual(['/wt/a'])
  })

  it('ohne nutzbares Git no-git, ohne Repository not-a-repository, ohne solche Arbeitskopie unknown-checkout', async () => {
    expect(await read(undefined, fakeGitCli())).toEqual({ reason: 'no-git' })
    expect(
      await readCheckoutState('/leer', undefined, { cli: fakeGitCli({ version }), files: filesOf() }, paths)
    ).toEqual({ reason: 'not-a-repository' })
    expect(await read('b')).toEqual({ reason: 'unknown-checkout' })
  })

  it('fehlt der Ordner eines Worktrees, den Git noch führt, ist es unknown-checkout', async () => {
    const files = filesOf({ '/wt/a': 'weg', '/wt/a/.git': 'weg' })
    const gone: GitFacts = {
      ...files,
      kind: async (entry) => (entry.startsWith('/wt/') ? undefined : files.kind(entry))
    }
    expect(await read('a', undefined, gone)).toEqual({ reason: 'unknown-checkout' })
  })

  it('zeigt der Eintrag auf einen Ordner, der eine andere Arbeitskopie ist, unknown-checkout', async () => {
    const files = filesOf({ '/repo/.git/worktrees/b/gitdir': '/repo/.git\n' })
    expect(await read('b', undefined, files)).toEqual({ reason: 'unknown-checkout' })
  })

  it('scheitert git status oder hält ein anderes git die Sperre des Index, failed statt eines Zwischenstands', async () => {
    expect(await read(undefined, fakeGitCli({ version, status: gitOutput('', 128) }))).toEqual({ reason: 'failed' })
    const locked = filesOf({ '/repo/.git/index.lock': '' })
    expect(await read(undefined, undefined, locked)).toEqual({ reason: 'failed' })
  })
})
