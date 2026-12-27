// Worktrees anlegen, entfernen und aufräumen, mit verlinktem node_modules:
//   npm run worktree:list -- [--pr <nummer>]
//   npm run worktree:add -- <branch> [--from <ref>] [--install]
//   npm run worktree:add -- --pr <nummer> [<name>] [--install]
//   npm run worktree:merge -- <branch> [--into <branch>] [--keep]
//   npm run worktree:remove -- <pfad|branch> [--delete-branch [--base <ref>]]
//   npm run worktree:tidy -- [--base <ref>] [--apply]
// Arbeit an einem PR: `--pr <nummer> <name>` legt `pr-<nummer>/<name>` vom Kopf-Branch des PRs an; ohne Namen den
// Worktree des Kopf-Branchs selbst. `merge` führt `pr-<nummer>/<name>` in den Worktree des Kopf-Branchs zusammen und
// entfernt danach Worktree und Branch (`--keep` behält sie). `list` zeigt je Worktree PR, Branch, Ordner und Stand.
// Der Ordner heißt wie der Branch (`feature/x` → `.claude/worktrees/feature-x`), damit Ordner und Branch zusammenfinden.
// node_modules ist eine Verknüpfung auf den Hauptcheckout (Windows: Junction). Entfernen löst sie zuerst, sonst löscht
// `git worktree remove` das node_modules des Hauptcheckouts mit. Aufräumen zeigt nur Kandidaten; erst `--apply` entfernt.
// Die Befehle stehen in scripts/lib/worktree-commands.mjs; hier entsteht nur der echte Kontext (git, gh, npm, fs).
import { spawnSync } from 'node:child_process'
import { existsSync, lstatSync, rmdirSync, statSync, symlinkSync, unlinkSync } from 'node:fs'
import { runWorktree } from '../lib/worktree-commands.mjs'

const windows = process.platform === 'win32'
const cwd = process.cwd()

/** @param {string} program @param {string[]} args @param {string} dir */
function run(program, args, dir) {
  const result = spawnSync(program, args, { cwd: dir, encoding: 'utf8' })
  return { ok: result.status === 0, out: (result.stdout ?? '').trim(), err: (result.stderr ?? '').trim() }
}

/** @param {string} path @returns {'none' | 'folder' | 'link'} */
function linkKind(path) {
  try {
    return lstatSync(path).isSymbolicLink() ? 'link' : 'folder'
  } catch {
    return 'none'
  }
}

/** Löst eine Verknüpfung; eine Junction unter Windows braucht rmdir. Nie rekursiv. @param {string} path */
function unlink(path) {
  try {
    unlinkSync(path)
  } catch {
    rmdirSync(path)
  }
}

/** @param {string} path */
function mtimeMs(path) {
  try {
    return statSync(path).mtimeMs
  } catch {
    return undefined
  }
}

/** @param {string} dir */
function npmInstall(dir) {
  return (
    spawnSync(windows ? 'npm.cmd' : 'npm', ['install'], { cwd: dir, stdio: 'inherit', shell: windows }).status === 0
  )
}

/** @type {import('../lib/worktree-commands.mjs').WorktreeContext} */
const context = {
  cwd,
  now: Date.now,
  log: (line) => console.log(line),
  git: (args, options = {}) => run('git', args, options.cwd ?? cwd),
  gh: (args) => run('gh', args, cwd),
  npmInstall,
  fs: {
    exists: existsSync,
    linkKind,
    unlink,
    symlink: (target, path) => symlinkSync(target, path, windows ? 'junction' : 'dir'),
    mtimeMs
  }
}

const [command, ...rest] = process.argv.slice(2)
const result = runWorktree(context, command, rest)
if (result.message) (result.ok ? console.log : console.error)(result.message)
if (!result.ok) process.exitCode = 1
