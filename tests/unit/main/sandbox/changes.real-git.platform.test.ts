/**
 * Änderungen einer Sandbox mit echtem `git` (ADR 0048, Entscheidung 9). Die Konfiguration des Nutzers blendet dabei
 * alles aus, was sie ausblenden kann.
 */
import { appendFile, mkdir, mkdtemp, realpath, rename, rm, stat, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { sandboxGit } from '@src/main/adapters/git-cli/sandbox'
import { gitEnvironment, spawnGit } from '@src/main/adapters/platform/git-launch'
import { createSandboxChanges } from '@src/main/sandbox'
import { absolutePath, type AbsolutePath } from '@src/shared/brands'

const TIMEOUT = { timeout: 60_000 }
const none = { commits: 0, stashes: 0, files: 0, drafts: 0, worktrees: 0, total: 0 }

let temp = ''
let path: AbsolutePath
let firstCommit = ''
let env: Record<string, string | undefined>

const runGit = (args: readonly string[], options: { cwd?: string; timeoutMs: number }) =>
  spawnGit('git', args, { ...options, env })

/** Wie der Nutzer oder ein Agent im Terminal. */
async function git(...args: string[]): Promise<string> {
  const user = ['-c', 'user.name=Test', '-c', 'user.email=test@localhost', '-c', 'core.excludesFile=/dev/null']
  const run = await runGit([...user, ...args], { cwd: path, timeoutMs: 20_000 })
  expect(run).toMatchObject({ exitCode: 0 })
  return 'stdout' in run ? run.stdout.trim() : ''
}
const write = (name: string, text = 'neu\n') => writeFile(join(path, name), text)

function changes(aside?: AbsolutePath) {
  const log = { error: vi.fn() }
  const markerOf = async () => ({ version: 1 as const, id: 'abc234', createdAt: 1, profile: 'profil', firstCommit })
  const folders = { has: async () => true }
  return createSandboxChanges({ git: sandboxGit({ runGit }), folders, markerOf, unsaved: async () => 0, log })(
    path,
    aside && { path: aside, firstCommit }
  )
}

beforeEach(async () => {
  temp = await realpath(await mkdtemp(join(tmpdir(), 'minimap-sandbox-changes-')))
  const home = join(temp, 'home')
  await mkdir(home)
  await writeFile(join(home, 'ignoriert'), '*\n')
  const ignored = join(home, 'ignoriert').replaceAll('\\', '/')
  const hiding = `[core]\n\texcludesFile = ${ignored}\n[status]\n\tshowUntrackedFiles = no\n\tshowStash = true\n`
  await writeFile(
    join(home, '.gitconfig'),
    `${hiding}[diff]\n\tignoreSubmodules = all\n[log]\n\tshowSignature = true\n`
  )
  const inherited = Object.entries(process.env).filter(([key]) => !/^(GIT_|XDG_)/i.test(key))
  env = gitEnvironment({ ...Object.fromEntries(inherited), HOME: home, USERPROFILE: home, GIT_CONFIG_NOSYSTEM: '1' })

  path = absolutePath(join(temp, 'sandbox-abc234'))
  await mkdir(join(path, '.minimap'), { recursive: true })
  await write('README.md', 'eins\n')
  await write('.gitignore', 'dist/\n')
  const excluded = ['.minimap/sandbox.json']
  const commit = await sandboxGit({ runGit }).firstCommit(path, { message: 'eins', excluded })
  if ('reason' in commit) throw new Error(commit.detail)
  firstCommit = commit.hash
  await write('.minimap/sandbox.json', '{}')
}, 30_000)
afterEach(() => rm(temp, { recursive: true, force: true, maxRetries: 5 }))

describe('Änderungen mit echtem Git', () => {
  it('ist unverändert, auch mit Ignoriertem und neuer Zeit, und schreibt den Index nicht', TIMEOUT, async () => {
    await mkdir(join(path, 'dist'))
    await write('dist/bau.js')
    await write('README.md', 'eins\n')
    const index = join(path, '.git', 'index')
    const before = (await stat(index)).mtimeMs
    expect(await changes()).toEqual(none)
    expect((await stat(index)).mtimeMs).toBe(before)
  })

  it('zählt geänderte und neue Dateien, was Nutzer und `.git/info/exclude` auch ausblenden', TIMEOUT, async () => {
    await write('README.md', 'zwei\n')
    await write('neu.txt')
    await write('versteckt.txt')
    await appendFile(join(path, '.git', 'info', 'exclude'), 'versteckt.txt\n')
    expect(await changes()).toEqual({ ...none, files: 3, total: 3 })
  })

  it.each<[string, string, string]>([
    ['im Hauptordner mit `*`', '', '*\n'],
    ['im Hauptordner, die sich selbst nennt', '', '.gitignore\nneu.txt\n'],
    ['in einem neuen Ordner', 'tief/unten/', '*\n'],
    ['in einem Ordner mit Dateien aus dem ersten Commit', '.minimap/', '*\n'],
    ['in einer Umgebung wie `.venv`', '.venv/', '*\n']
  ])('zählt eine neue `.gitignore`, die sich selbst ausblendet: %s', TIMEOUT, async (_name, folder, rules) => {
    // Der Hauptordner hat hier noch keine; der erste Commit bleibt derselbe Vergleich.
    if (!folder) {
      await git('rm', '--quiet', '.gitignore')
      await git('commit', '--quiet', '-m', 'ohne')
      firstCommit = await git('rev-parse', 'HEAD')
    }
    await mkdir(join(path, folder, 'mehr'), { recursive: true })
    await write(`${folder}neu.txt`)
    await write(`${folder}mehr/neu.txt`)
    await write(`${folder}.gitignore`, rules)
    expect(await changes()).toEqual({ ...none, files: 1, total: 1 })
  })

  it(
    'zählt eine sichtbare neue `.gitignore` einmal, eine geänderte auch, wenn sie alles Neue ausblendet',
    TIMEOUT,
    async () => {
      await mkdir(join(path, 'src'))
      await write('src/.gitignore', '*.log\n')
      await write('src/lauf.log')
      expect(await changes()).toEqual({ ...none, files: 1, total: 1 })
      await rm(join(path, 'src'), { recursive: true })
      await write('.gitignore', '*\n')
      await write('neu.txt')
      expect(await changes()).toEqual({ ...none, files: 1, total: 1 })
    }
  )

  it('übergeht, was in einem Ordner liegt, den der erste Commit ausnimmt', TIMEOUT, async () => {
    await mkdir(join(path, 'dist', 'paket'), { recursive: true })
    await write('dist/.gitignore', '*\n')
    await write('dist/paket/.gitignore', '*\n')
    await write('dist/paket/index.js')
    expect(await changes()).toEqual(none)
  })

  it('zählt Commits auf jedem Branch und am losgelösten HEAD', TIMEOUT, async () => {
    await git('switch', '--quiet', '-c', 'idee')
    await git('commit', '--quiet', '--allow-empty', '-m', 'zwei')
    await git('switch', '--quiet', 'main')
    expect(await changes()).toEqual({ ...none, commits: 1, total: 1 })
    await git('switch', '--quiet', '--detach')
    await git('commit', '--quiet', '--allow-empty', '-m', 'drei')
    expect(await changes()).toEqual({ ...none, commits: 2, total: 2 })
  })

  it('zählt einen Stash einmal', TIMEOUT, async () => {
    await write('README.md', 'zwei\n')
    await git('stash', 'push', '--quiet')
    expect(await changes()).toEqual({ ...none, stashes: 1, total: 1 })
  })

  it('zählt eine umgeschriebene Geschichte, auch wenn der erste Commit ganz fehlt', TIMEOUT, async () => {
    await git('commit', '--quiet', '--amend', '-m', 'anders')
    expect(await changes()).toEqual({ ...none, commits: 1, total: 1 })
    firstCommit = 'd'.repeat(40)
    expect(await changes()).toEqual({ ...none, commits: 1, total: 1 })
  })

  it('zählt Worktrees daneben und im Ordner je einmal, Reste daneben auch', TIMEOUT, async () => {
    await git('worktree', 'add', '--quiet', '-b', 'a', `${path}.worktrees/a`)
    await git('worktree', 'add', '--quiet', '-b', 'b', '.claude/worktrees/b')
    expect(await changes()).toEqual({ ...none, worktrees: 2, total: 2 })
    await git('worktree', 'add', '--quiet', '-b', 'c', `${path}.worktrees/tief/c`)
    await mkdir(`${path}.worktrees/rest`)
    expect(await changes()).toEqual({ ...none, worktrees: 4, total: 4 })
  })

  it('zählt am umbenannten Ordner genauso, auch einen Worktree mit altem Ort', TIMEOUT, async () => {
    const aside = absolutePath(join(temp, '.loeschen-abc234'))
    await rename(path, aside)
    expect(await changes(aside)).toEqual(none)
    await writeFile(join(aside, 'neu.txt'), 'n')
    expect(await changes(aside)).toEqual({ ...none, files: 1, total: 1 })
    await rm(join(aside, 'neu.txt'))
    await rename(aside, path)
    expect(await changes()).toEqual(none)
    await git('worktree', 'add', '--quiet', '-b', 'a', `${path}.worktrees/a`)
    await rename(path, aside)
    await rename(`${path}.worktrees`, `${aside}.worktrees`)
    expect(await changes(aside)).toMatchObject({ files: 0, worktrees: expect.any(Number) })
    expect(await changes(aside)).not.toMatchObject({ worktrees: 0 })
  })

  it('ist unbekannt, wenn sich der Ordner der Worktrees nicht lesen lässt', TIMEOUT, async () => {
    await writeFile(`${path}.worktrees`, 'kein Ordner')
    expect(await changes()).toEqual({ reason: 'unknown' })
  })

  it('ist unbekannt, wenn Git Änderungen an einer Datei nicht mehr sehen soll', TIMEOUT, async () => {
    await git('update-index', '--assume-unchanged', 'README.md')
    await write('README.md', 'zwei\n')
    expect(await changes()).toEqual({ reason: 'unknown' })
  })

  it('ist unbekannt ohne Repository, auch wenn weiter oben eines liegt', TIMEOUT, async () => {
    await rename(join(path, '.git'), join(temp, '.git'))
    expect(await changes()).toEqual({ reason: 'unknown' })
  })

  it('ist unbekannt mit beschädigtem Index', TIMEOUT, async () => {
    await writeFile(join(path, '.git', 'index'), 'kaputt')
    expect(await changes()).toEqual({ reason: 'unknown' })
  })
})
