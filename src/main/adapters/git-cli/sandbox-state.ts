/**
 * Was in einer Sandbox seit ihrem ersten Commit dazukam, nur lesend (ADR 0048, Abschnitt „Git“). Nach der Antwort
 * löscht Minimap vielleicht ohne Frage: Jeder Zweifel ist darum ein Grund, nie eine Null.
 */
import { readdir } from 'node:fs/promises'
import { isAbsolute, join, relative, sep } from 'node:path'
import type { AbsolutePath } from '../../../shared/brands'
import { worktreesFolderName } from '../../../shared/sandbox/folder-name'
import type { GitRun } from '../../ports/git-cli'
import type { HostPlatform } from '../../ports/host-platform'
import type { SandboxGitRefusal, SandboxGitState } from '../../ports/sandbox-git'
import { codeOf } from '../node-files/write'
import { oid } from './publish-status'
import { NEUTRAL, refusalOf } from './sandbox-run'

/**
 * Das Repository steht fest: Fehlt `.git`, fände Git sonst eines weiter oben, und ein `core.worktree` lenkte es um.
 * `core.longpaths`: Ohne das überginge Git unter Windows lange Pfade.
 */
const READ = [
  '--no-optional-locks',
  '--no-replace-objects',
  '--git-dir=.git',
  '--work-tree=.',
  ...NEUTRAL,
  '-c',
  'core.longpaths=true',
  '-c',
  'core.untrackedCache=false',
  '-c',
  'log.showSignature=false'
]

const TIMEOUT_MS = 10_000

type Read = { text: string } | SandboxGitRefusal

/** Kleinbuchstabe oder `S`: Git sieht Änderungen an dieser Datei nicht mehr (`assume-unchanged`, `skip-worktree`). */
const HIDDEN_FILE = /^[a-zS] /

const parts = (text: string, separator: string): string[] => text.split(separator).filter(Boolean)

function reader(platform: Pick<HostPlatform, 'runGit'>, folder: AbsolutePath) {
  const run = (args: readonly string[]): Promise<GitRun> =>
    platform.runGit([...READ, ...args], { cwd: folder, timeoutMs: TIMEOUT_MS })
  return {
    run,
    /** Eine Warnung zählt als Scheitern: So meldet Git etwa einen Ordner, den es nicht lesen konnte. */
    async read(step: string, ...args: string[]): Promise<Read> {
      const result = await run([step, ...args])
      const refused = refusalOf(step, result)
      if (refused) return refused
      if ('reason' in result) return { reason: 'failed', detail: `git ${step}` }
      const warning = result.stderr.trim()
      return warning ? { reason: 'failed', detail: `git ${step}: ${warning}` } : { text: result.stdout }
    }
  }
}

type Reader = ReturnType<typeof reader>

/** Ohne Groß und klein: Auf Windows und macOS gilt auch `.GitIgnore`. */
const IGNORE_FILE = /(?:^|\/)\.gitignore$/i

/**
 * Die Namen der neuen Dateien. Nur die `.gitignore` der Sandbox gilt, nicht `.git/info/exclude`: Dort stünde ein
 * Eintrag, den niemand sieht. Eine neue `.gitignore` kann sich selbst ausblenden (`*`) und mit ihr alles Neue; darum
 * zählt sie auch dann. `--directory`: Einen ausgenommenen Ordner wie `node_modules` nennt Git, ohne ihn zu durchsuchen.
 */
async function readUntracked({ read }: Reader, excluded: readonly string[]): Promise<string[] | SandboxGitRefusal> {
  const others = ['-z', '--others', '--exclude-per-directory=.gitignore']
  const [visible, ignored] = await Promise.all([
    read('ls-files', ...others, ...excluded.map((entry) => `--exclude=/${entry}`)),
    read('ls-files', ...others, '--ignored', '--directory')
  ])
  if ('reason' in visible) return visible
  if ('reason' in ignored) return ignored
  return [...parts(visible.text, '\0'), ...parts(ignored.text, '\0').filter((entry) => IGNORE_FILE.test(entry))]
}

/** Geänderte Dateien, ohne neue; und die Namen der neuen. */
async function readFiles(
  git: Reader,
  excluded: readonly string[]
): Promise<{ changed: number; untracked: string[] } | SandboxGitRefusal> {
  const [status, untracked, index] = await Promise.all([
    git.read('status', '--porcelain=v2', '-z', '--untracked-files=no', '--ignore-submodules=none', '--no-renames'),
    readUntracked(git, excluded),
    git.read('ls-files', '-z', '-v')
  ])
  if ('reason' in status) return status
  if ('reason' in untracked) return untracked
  if ('reason' in index) return index
  if (parts(index.text, '\0').some((line) => HIDDEN_FILE.test(line)))
    return { reason: 'failed', detail: 'git ls-files: hidden files' }
  const changed = parts(status.text, '\0').filter((line) => !line.startsWith('#')).length
  return { changed, untracked }
}

/** Commits nach dem ersten auf jedem Ref und HEAD, auch dem der Worktrees; ohne den ersten zählen alle. */
async function readCommits(
  { run, read }: Reader,
  firstCommit: string
): Promise<{ commits: number } | SandboxGitRefusal> {
  const first = await run(['cat-file', '-e', firstCommit])
  // 1: Das Objekt fehlt, die Geschichte ist also umgeschrieben. Alles andere ist ein Fehler.
  const lost = !('reason' in first) && first.exitCode === 1
  const refused = lost ? undefined : refusalOf('cat-file', first)
  if (refused) return refused
  const since = lost ? [] : ['--not', firstCommit]
  const counted = await read('rev-list', '--count', '--exclude=refs/stash', '--all', ...since)
  if ('reason' in counted) return counted
  const text = counted.text.trim()
  if (!/^\d+$/.test(text)) return { reason: 'failed', detail: 'git rev-list: no number' }
  return { commits: Math.max(lost ? 1 : 0, Number(text)) }
}

async function readStashes({ read }: Reader): Promise<{ stashes: number } | SandboxGitRefusal> {
  const list = await read('stash', 'list', '--format=%H')
  return 'reason' in list ? list : { stashes: parts(list.text, '\n').filter((line) => oid.test(line.trim())).length }
}

/** Der Hauptordner und die Worktrees, wie Git sie nennt. */
async function readWorktrees({ read }: Reader): Promise<{ main: string; linked: string[] } | SandboxGitRefusal> {
  const list = await read('worktree', 'list', '--porcelain', '-z')
  if ('reason' in list) return list
  const [main, ...linked] = parts(list.text, '\0')
    .filter((line) => line.startsWith('worktree '))
    .map((line) => line.slice('worktree '.length))
  return main === undefined ? { reason: 'failed', detail: 'git worktree: empty list' } : { main, linked }
}

/** Ob `path` der Ordner selbst ist oder darin liegt; beide absolut, in der Schreibweise des Systems oder der von Git. */
function isWithin(folder: string, path: string): boolean {
  const way = relative(folder, path)
  return way !== '..' && !way.startsWith(`..${sep}`) && !isAbsolute(way)
}

/** Was in `<sandbox>.worktrees` liegt, ohne dass Git es als Worktree kennt: Auch das ginge beim Löschen mit. */
async function readStray(folder: AbsolutePath, linked: readonly string[]): Promise<string[] | SandboxGitRefusal> {
  const beside = worktreesFolderName(folder)
  try {
    const paths = (await readdir(beside)).map((name) => join(beside, name))
    return paths.filter((path) => !linked.some((worktree) => isWithin(path, worktree)))
  } catch (error) {
    return codeOf(error) === 'ENOENT' ? [] : { reason: 'failed', detail: String(error) }
  }
}

export async function readSandboxState(
  platform: Pick<HostPlatform, 'runGit'>,
  folder: AbsolutePath,
  { firstCommit, excluded }: { firstCommit: string; excluded: readonly string[] }
): Promise<SandboxGitState | SandboxGitRefusal> {
  if (!oid.test(firstCommit)) return { reason: 'failed', detail: 'first commit: no hash' }
  const git = reader(platform, folder)
  // Die Dateien zuerst: Wird währenddessen committet, sieht das eine oder das andere die Änderung.
  const files = await readFiles(git, excluded)
  if ('reason' in files) return files
  const [commits, stashes, worktrees] = await Promise.all([
    readCommits(git, firstCommit),
    readStashes(git),
    readWorktrees(git)
  ])
  if ('reason' in commits) return commits
  if ('reason' in stashes) return stashes
  if ('reason' in worktrees) return worktrees
  const stray = await readStray(folder, worktrees.linked)
  if ('reason' in stray) return stray
  // Ein Worktree im Ordner steht als neuer Ordner da; er zählt schon als Worktree.
  const nested = new Set(worktrees.linked.map((path) => `${path}/`))
  const untracked = files.untracked.filter((entry) => !nested.has(`${worktrees.main}/${entry}`))
  return { ...commits, ...stashes, files: files.changed + untracked.length, worktrees: [...worktrees.linked, ...stray] }
}
