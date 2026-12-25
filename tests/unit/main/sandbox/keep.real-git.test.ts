/**
 * Eine Sandbox mit echtem `git` behalten (ADR 0048): Danach kennt sie jeden Worktree an seinem neuen Ort, und in jedem
 * geht Git. Einmal umbenannt, einmal wie auf ein anderes Laufwerk kopiert.
 */
import { mkdir, mkdtemp, readdir, realpath, rename, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, expect, it } from 'vitest'
import { sandboxGit } from '@src/main/adapters/git-cli/sandbox'
import { discardFolder } from '@src/main/adapters/node-files/discard-folder'
import { sandboxFolders } from '@src/main/adapters/node-files/sandbox-folders'
import { gitEnvironment, spawnGit } from '@src/main/adapters/platform/git-launch'
import { absolutePath, type AbsolutePath } from '@src/shared/brands'
import { sandboxMarkerText } from '@src/shared/sandbox/marker'
import { deletionIn, never, NOW } from './deletion.testutil'

let temp = ''
let env: Record<string, string | undefined>
beforeEach(async () => {
  temp = await realpath(await mkdtemp(join(tmpdir(), 'minimap-sandbox-keep-')))
  const inherited = Object.entries(process.env).filter(([key]) => !/^(GIT_|XDG_)/i.test(key))
  env = gitEnvironment({ ...Object.fromEntries(inherited), HOME: temp, USERPROFILE: temp, GIT_CONFIG_NOSYSTEM: '1' })
})
afterEach(async () => {
  await discardFolder(temp, { signal: never() })
  await rm(temp, { recursive: true, force: true })
})

const runGit = (args: readonly string[], options: { cwd?: string; timeoutMs: number }) =>
  spawnGit('git', args, { ...options, env })

async function git(cwd: string, ...args: string[]): Promise<string> {
  const run = await runGit(['-c', 'user.name=Test', '-c', 'user.email=test@localhost', ...args], {
    cwd,
    timeoutMs: 20_000
  })
  expect(run).toMatchObject({ exitCode: 0 })
  return 'stdout' in run ? run.stdout.trim() : ''
}

/** Die Ordner aus `git worktree list`; ein verlorener stünde dort als `prunable`. */
async function worktreesOf(folder: string): Promise<string[]> {
  const lines = (await git(folder, 'worktree', 'list', '--porcelain')).split(/\r?\n/)
  expect(lines.filter((line) => line.startsWith('prunable'))).toEqual([])
  return lines.filter((line) => line.startsWith('worktree ')).map((line) => absolutePath(join(line.slice(9))))
}

async function sandboxAt(path: AbsolutePath, outside: string) {
  await mkdir(join(path, '.minimap'), { recursive: true })
  await writeFile(join(path, 'README.md'), 'eins\n')
  const excluded = ['.minimap/sandbox.json']
  const commit = await sandboxGit({ runGit }).firstCommit(path, { message: 'eins', excluded })
  if ('reason' in commit) throw new Error(commit.detail)
  const marker = { id: 'abc234', createdAt: NOW, profile: 'profil', firstCommit: commit.hash }
  await writeFile(join(path, '.minimap', 'sandbox.json'), sandboxMarkerText(marker))
  // Wie Minimap sie anlegt, mit Sperre; einer im Ordner selbst und einer an einem anderen Ort.
  await git(path, 'worktree', 'add', '--quiet', '--lock', '-b', 'ast', join(`${path}.worktrees`, 'ast'))
  await git(path, 'worktree', 'add', '--quiet', '-b', 'innen', join(path, '.claude', 'worktrees', 'innen'))
  await git(path, 'worktree', 'add', '--quiet', '-b', 'aussen', outside)
  await writeFile(join(`${path}.worktrees`, 'ast', 'offen.txt'), 'offen')
}

it.each([
  ['umbenannt', false],
  ['kopiert', true]
])('verbindet alle Worktrees neu: %s', { timeout: 90_000 }, async (_name, otherDrive) => {
  const root = absolutePath(join(temp, 'userData', 'Sandboxes'))
  const path = absolutePath(join(root, 'sandbox-abc234'))
  const place = absolutePath(join(temp, 'mit leerzeichen'))
  const outside = join(temp, 'anderswo')
  await mkdir(place)
  await sandboxAt(path, outside)
  const move = async (from: string, to: string) => {
    if (otherDrive && from.startsWith(root) !== to.startsWith(root))
      throw Object.assign(new Error('EXDEV'), { code: 'EXDEV' })
    await rename(from, to)
  }
  const folders = { move: sandboxFolders(move).move }
  const target = deletionIn(root, { folders, git: sandboxGit({ runGit }) })
  const kept = join(place, 'sandbox-abc234')
  expect(await target.keeping.move(path, place, { signal: never() })).toEqual({ kept: true, path: kept, gaps: [] })
  expect(target.log.error.mock.calls).toEqual([])

  const linked = [join(`${kept}.worktrees`, 'ast'), join(kept, '.claude', 'worktrees', 'innen'), outside]
  const all = [kept, ...linked].sort()
  // Aus jedem gefragt: Die Verbindung geht in beide Richtungen.
  for (const folder of all) expect((await worktreesOf(folder)).sort()).toEqual(all)
  expect(await git(join(`${kept}.worktrees`, 'ast'), 'status', '--porcelain')).toBe('?? offen.txt')
  expect(await git(outside, 'status', '--porcelain')).toBe('')
  expect(await git(kept, 'status', '--porcelain')).toBe('?? .claude/')
  await git(kept, 'fsck', '--strict')
  expect(await readdir(root)).toEqual([])
})
