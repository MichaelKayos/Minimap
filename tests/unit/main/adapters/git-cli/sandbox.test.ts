import { mkdtemp, readFile, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { sandboxGit } from '@src/main/adapters/git-cli/sandbox'
import type { GitRun } from '@src/main/ports/git-cli'
import { absolutePath, type AbsolutePath } from '@src/shared/brands'

let folder: AbsolutePath
beforeEach(async () => {
  folder = absolutePath(await mkdtemp(join(tmpdir(), 'minimap-sandbox-git-')))
})
afterEach(() => rm(folder, { recursive: true, force: true }))

const ok = (stdout = ''): GitRun => ({ stdout, stderr: '', exitCode: 0 })
const hash = 'a'.repeat(40)
const commit = { message: 'eins', excluded: ['.minimap/sandbox.json'] }

/** Der Befehl hinter den Optionen von `git`. */
const commandOf = (args: readonly string[]): string =>
  args.find((arg, index) => !arg.startsWith('-') && args[index - 1] !== '-c') ?? args[0] ?? ''

/** Antworten je Befehl; ohne Angabe gelingt alles. */
function gitWith(answers: Record<string, GitRun> = {}) {
  const runGit = vi.fn(async (args: readonly string[]) => {
    const command = commandOf(args)
    return answers[command] ?? ok(command === 'rev-parse' ? `${hash}\n` : '')
  })
  return { git: sandboxGit({ runGit }), commands: () => runGit.mock.calls.map(([args]) => commandOf(args)) }
}

describe('Repository einer Sandbox', () => {
  it('legt es an, blendet die Markierung aus und nennt den ersten Commit', async () => {
    const { git, commands } = gitWith()
    expect(await git.firstCommit(folder, commit)).toEqual({ hash })
    // Kein `config`: An der Konfiguration des Nutzers ändert sich nichts.
    expect(commands()).toEqual(['init', 'add', 'commit', 'rev-parse'])
    expect(await readFile(join(folder, '.git', 'info', 'exclude'), 'utf8')).toBe('/.minimap/sandbox.json\n')
  })

  it.each<[string, GitRun, string]>([
    ['Git fehlt', { reason: 'missing' }, 'missing'],
    ['Zeitlimit', { reason: 'timeout' }, 'failed'],
    ['Laufwerk voll', { stdout: '', stderr: 'fatal: write error: No space left on device', exitCode: 128 }, 'no-space'],
    ['anderer Fehler', { stdout: '', stderr: 'fatal: kaputt', exitCode: 128 }, 'failed']
  ])('hört beim ersten Fehler auf: %s', async (_name, answer, reason) => {
    const { git, commands } = gitWith({ add: answer })
    expect(await git.firstCommit(folder, commit)).toMatchObject({ reason })
    expect(commands()).toEqual(['init', 'add'])
  })

  it.each(['init', 'commit', 'rev-parse'])('meldet auch ein Scheitern von %s', async (command) => {
    const { git } = gitWith({ [command]: { stdout: '', stderr: '', exitCode: 1 } })
    expect(await git.firstCommit(folder, commit)).toMatchObject({ reason: 'failed', detail: `git ${command}: 1` })
  })

  it('nimmt keine Antwort ohne Hash an', async () => {
    const { git } = gitWith({ 'rev-parse': ok('HEAD') })
    expect(await git.firstCommit(folder, commit)).toMatchObject({ reason: 'failed' })
  })

  it('weiß vorher, ob Git da ist', async () => {
    expect(await gitWith({ '--version': ok('git version 2.50.0') }).git.ready()).toBe(true)
    expect(await gitWith({ '--version': { reason: 'missing' } }).git.ready()).toBe(false)
  })
})

describe('Worktrees neu verbinden', () => {
  it('nennt Git das Repository und jeden Ordner mit vollem Pfad', async () => {
    const runGit = vi.fn(async (_args: readonly string[], _options: { cwd?: string }) => ok())
    const worktree = absolutePath(join(folder, '-ast'))
    expect(await sandboxGit({ runGit }).repair(folder, [worktree])).toBeUndefined()
    const [args, options] = runGit.mock.calls[0] ?? []
    expect(args?.slice(-4)).toEqual(['worktree', 'repair', '--', worktree])
    expect(args).toContain(`--git-dir=${join(folder, '.git')}`)
    expect(options).toMatchObject({ cwd: folder })
  })

  it('nennt den Grund, wenn einer sich nicht verbinden lässt', async () => {
    const { git } = gitWith({ worktree: { stdout: '', stderr: 'error: kaputt', exitCode: 1 } })
    expect(await git.repair(folder, [folder])).toEqual({
      reason: 'failed',
      detail: 'git worktree repair: error: kaputt'
    })
  })
})

describe('Stand einer Sandbox lesen', () => {
  const clean = { 'rev-list': ok('0\n'), worktree: ok(`worktree ${'/s/sandbox-abc234'}\0HEAD ${hash}\0\0`) }
  const read = (answers: Record<string, GitRun>) =>
    gitWith({ ...clean, ...answers }).git.state(folder, { firstCommit: hash, excluded: commit.excluded })

  it('ist leer, wenn nichts dazukam', async () => {
    expect(await read({})).toEqual({ commits: 0, stashes: 0, files: 0, worktrees: [] })
  })

  it.each<[string, Record<string, GitRun>]>([
    ['Zeitlimit', { status: { reason: 'timeout' } }],
    ['eine Warnung trotz Erfolg', { status: { stdout: '', stderr: 'warning: could not open directory', exitCode: 0 } }],
    ['Fehler bei den neuen Dateien', { 'ls-files': { stdout: '', stderr: '', exitCode: 128 } }],
    ['erster Commit nicht lesbar', { 'cat-file': { stdout: '', stderr: 'fatal: kaputt', exitCode: 128 } }],
    ['keine Zahl der Commits', { 'rev-list': ok('') }],
    ['Fehler bei den Stashes', { stash: { stdout: '', stderr: '', exitCode: 1 } }],
    ['leere Liste der Worktrees', { worktree: ok('') }]
  ])('nennt einen Grund statt einer Null: %s', async (_name, answers) => {
    expect(await read(answers)).toMatchObject({ reason: 'failed' })
  })

  it('sagt, dass Git fehlt', async () => {
    expect(await read({ status: { reason: 'missing' } })).toEqual({ reason: 'missing' })
  })
})
