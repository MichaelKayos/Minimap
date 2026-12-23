/**
 * Die eine Ableitung der Arbeitskopie (architecture/131, 132, 127): Ordner → Kennung für `git.*` und `worktrees.*`,
 * Kennung → Ordner für `api.git.state`. Mit `path.posix`, damit die Pfade auf jedem System gleich aussehen.
 */
import path from 'node:path'
import { describe, expect, it } from 'vitest'
import { checkoutIdOfFolder, checkoutIdOfWorktree, folderOfCheckout } from '@src/main/git/checkout-ids'
import type { GitFacts } from '@src/shared/git/git-location'

const paths = path.posix

/** Dateien als Tabelle: ein Ordner hat `undefined` als Text. */
function filesOf(table: Record<string, string | undefined>): GitFacts {
  return {
    kind: async (entry) => (entry in table ? (table[entry] === undefined ? 'directory' : 'file') : undefined),
    readText: async (entry) => table[entry]
  }
}

/** `/repo` mit den Worktrees `/wt/a` (Name `a`) und `/wt/b` (Name `b1`, weil `b` schon vergeben war). */
const repository = {
  '/repo/.git': undefined,
  '/repo/.git/worktrees/a/gitdir': '/wt/a/.git\n',
  '/repo/.git/worktrees/a/commondir': '../..\n',
  '/repo/.git/worktrees/b1/gitdir': '/wt/b/.git\n',
  '/repo/.git/worktrees/b1/commondir': '../..\n',
  '/wt/a/.git': 'gitdir: /repo/.git/worktrees/a\n',
  '/wt/b/.git': 'gitdir: /repo/.git/worktrees/b1\n'
}

describe('checkoutIdOfFolder', () => {
  it('der Hauptordner ist leer, ein Worktree heißt wie sein Eintrag unter .git/worktrees/', async () => {
    const files = filesOf(repository)
    expect(await checkoutIdOfFolder('/repo', files, paths)).toBe('')
    expect(await checkoutIdOfFolder('/wt/a', files, paths)).toBe('a')
    expect(await checkoutIdOfFolder('/wt/b', files, paths)).toBe('b1')
  })

  it('ein Ordner ohne eigenes .git hat keine Kennung, auch wenn ein Ordner darüber eines hat', async () => {
    expect(await checkoutIdOfFolder('/repo/src', filesOf(repository), paths)).toBeUndefined()
    expect(await checkoutIdOfFolder('/nirgends', filesOf({}), paths)).toBeUndefined()
  })
})

describe('checkoutIdOfWorktree', () => {
  it('fehlt der Ordner, nennt der Git-Ordner die Kennung, solange er auf ihn zeigt', async () => {
    const { ['/wt/a/.git']: _gone, ...rest } = repository
    expect(await checkoutIdOfWorktree('/repo', '/wt/a', filesOf(rest), paths)).toBe('a')
  })

  it('sonst keine: kein Eintrag, oder einer, der auf einen anderen Ordner zeigt', async () => {
    const { ['/wt/b/.git']: _gone, ...rest } = repository
    // Der Eintrag `b` gehört nicht zu `/wt/b`; den Namen `b1` kennt nur der Ordner selbst.
    expect(await checkoutIdOfWorktree('/repo', '/wt/b', filesOf(rest), paths)).toBeUndefined()
    expect(await checkoutIdOfWorktree('/repo', '/wt/c', filesOf(rest), paths)).toBeUndefined()
    const elsewhere = filesOf({ ...rest, '/repo/.git/worktrees/b/gitdir': '/anders/.git' })
    expect(await checkoutIdOfWorktree('/repo', '/wt/b', elsewhere, paths)).toBeUndefined()
  })
})

describe('folderOfCheckout', () => {
  const files = filesOf(repository)

  it('ohne Kennung die Umgebung selbst, mit ihrer Kennung', async () => {
    expect(await folderOfCheckout('/repo', undefined, files, paths)).toEqual({ folder: '/repo', checkout: '' })
    expect(await folderOfCheckout('/wt/b', undefined, files, paths)).toEqual({ folder: '/wt/b', checkout: 'b1' })
  })

  it('ein Name über worktrees/<name>/gitdir, der Hauptordner auch aus einem Worktree heraus', async () => {
    expect(await folderOfCheckout('/repo', 'b1', files, paths)).toEqual({ folder: '/wt/b', checkout: 'b1' })
    expect(await folderOfCheckout('/wt/a', '', files, paths)).toEqual({ folder: '/repo', checkout: '' })
    expect(await folderOfCheckout('/wt/a', 'b1', files, paths)).toEqual({ folder: '/wt/b', checkout: 'b1' })
  })

  it('unbekannte Kennung und Ordner ohne Repository', async () => {
    expect(await folderOfCheckout('/repo', 'b', files, paths)).toEqual({ reason: 'unknown-checkout' })
    expect(await folderOfCheckout('/leer', undefined, filesOf({}), paths)).toEqual({ reason: 'not-a-repository' })
    // Ein Repository ohne Arbeitskopie (bare) hat keinen Hauptordner.
    const bare = filesOf({ '/srv/x.git/worktrees/w/gitdir': '/w/.git', '/w/.git': 'gitdir: /srv/x.git/worktrees/w' })
    const outside = filesOf({
      '/srv/x.git/worktrees/w/gitdir': '/w/.git',
      '/srv/x.git/worktrees/w/commondir': '../..',
      '/w/.git': 'gitdir: /srv/x.git/worktrees/w'
    })
    expect(await folderOfCheckout('/w', '', outside, paths)).toEqual({ reason: 'unknown-checkout' })
    expect(await folderOfCheckout('/w', undefined, bare, paths)).toEqual({ folder: '/w', checkout: 'w' })
  })
})
