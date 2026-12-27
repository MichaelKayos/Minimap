import { describe, expect, it, vi } from 'vitest'
import table from '@fixtures/git/worktree-details.json'
import lineTable from '@fixtures/git/diff-lines.json'
import { createWorktreeCommits } from '@src/main/git/worktree-commits'
import { worktreeDiff } from '@src/main/git/worktree-diff'
import type { GitRun } from '@src/main/ports/git-cli'
import { diffLinesOf, MAX_DIFF_LINES } from '@src/shared/git/diff-lines'
import { MAX_DETAIL_FILES } from '@src/shared/git/worktree-details'
import type { WorktreeComparison } from '@src/shared/git/worktree-diff'
import { fakeGitCli, gitOutput } from '../../../fakes/git-cli'
import { fakeWorktreeFiles } from '../../../fakes/worktree-files'

const WORKTREE = '/repo.worktrees/karte'
const BRANCH = 'minimap/feat/01-a'
const PATCH = lineTable.patches[0]!.patch
const branch = { kind: 'branch' } as const
const uncommitted = { kind: 'uncommitted' } as const

const listing = gitOutput(
  `worktree /repo\nHEAD ${'d'.repeat(40)}\nbranch refs/heads/main\n\n` +
    `worktree ${WORKTREE}\nHEAD ${'f'.repeat(40)}\nbranch refs/heads/${BRANCH}\n\n`
)

/** Git mit den aufgezeichneten Listen und einem Diff, dazu Ordner und Gedächtnis. */
function setup(answers: Parameters<typeof fakeGitCli>[0] = {}, base: string | null = null) {
  const cli = fakeGitCli({
    listWorktrees: listing,
    status: gitOutput(table.uncommitted[0]!.output),
    changedFiles: table.changedFiles[0]!.run as GitRun,
    fileDiff: gitOutput(PATCH),
    ...answers
  })
  const files = fakeWorktreeFiles(['/repo', WORKTREE])
  const memory = { recall: () => ({ owner: { kind: 'none' as const }, ...(base ? { base } : {}) }) }
  const sources = { cli, files, platform: 'posix' as const, log: { error: vi.fn() } }
  return {
    files,
    diff: (path: string, comparison: WorktreeComparison, worktree: string | null = WORKTREE) =>
      worktreeDiff('/repo', { worktree, comparison, path }, sources, memory as never, createWorktreeCommits(cli)),
    diffCalls: () => cli.calls.filter(({ command }) => command === 'fileDiff').map(({ args }) => args)
  }
}

describe('worktreeDiff: eine committete Datei', () => {
  it('vergleicht im Hauptordner mit der Basis und nennt Art, Zeilen und Vergleich aus der Liste', async () => {
    const { diff, diffCalls, files } = setup()
    expect(await diff('alt.txt', branch)).toEqual({
      ok: true,
      patch: PATCH,
      truncated: false,
      change: 'modified',
      from: null,
      lines: { added: 2, deleted: 1 },
      range: { base: 'main', tip: BRANCH }
    })
    expect(diffCalls()).toEqual([['/repo', { base: 'main', branch: BRANCH }, ['alt.txt']]])
    expect(files.reads).toEqual([])
  })

  it('gibt bei einer Umbenennung beide Pfade, den alten aus der eigenen Liste', async () => {
    const { diff, diffCalls } = setup({}, 'develop')
    expect(await diff('nachher mit ü.md', branch)).toMatchObject({ ok: true, change: 'renamed', from: 'vorher.md' })
    expect(diffCalls()).toEqual([['/repo', { base: 'develop', branch: BRANCH }, ['nachher mit ü.md', 'vorher.md']]])
  })

  it('kürzt einen langen Diff', async () => {
    const { diff } = setup({ fileDiff: gitOutput('+x\n'.repeat(MAX_DIFF_LINES + 1)) })
    expect(await diff('alt.txt', branch)).toMatchObject({ truncated: true, patch: '+x\n'.repeat(MAX_DIFF_LINES) })
  })
})

describe('worktreeDiff: eine offene Änderung', () => {
  it('vergleicht im Ordner des Worktrees mit HEAD', async () => {
    const { diff, diffCalls, files } = setup()
    expect(await diff('bleibt.txt', uncommitted)).toEqual({
      ok: true,
      patch: PATCH,
      truncated: false,
      change: 'modified',
      from: null,
      lines: null,
      range: null
    })
    expect(diffCalls()).toEqual([[WORKTREE, 'HEAD', ['bleibt.txt']]])
    // Eine verfolgte Datei liest nur git, nie Minimap selbst.
    expect(files.reads).toEqual([])
  })

  it('gibt bei einer vorgemerkten Umbenennung beide Pfade, den alten aus der eigenen Liste', async () => {
    const { diff, diffCalls } = setup()
    expect(await diff('bild2.bin', uncommitted)).toMatchObject({ ok: true, change: 'renamed', from: 'bild.bin' })
    expect(diffCalls()).toEqual([[WORKTREE, 'HEAD', ['bild2.bin', 'bild.bin']]])
  })

  it('eine Kopie ist neu: Ihre Vorlage kommt nicht in den Diff', async () => {
    const zero = '0'.repeat(40)
    const copied = `2 C. N... 100644 100644 100644 ${zero} ${zero} C100 kopie.txt\0vorlage.txt\0`
    const { diff, diffCalls } = setup({ status: gitOutput(`# branch.oid ${'f'.repeat(40)}\0${copied}`) })
    expect(await diff('kopie.txt', uncommitted)).toMatchObject({ ok: true, change: 'added' })
    expect(diffCalls()).toEqual([[WORKTREE, 'HEAD', ['kopie.txt']]])
  })

  it('geht auch im Hauptordner, dort ohne Vergleich mit einer Basis', async () => {
    const { diff, diffCalls } = setup()
    expect(await diff('alt.txt', uncommitted, null)).toMatchObject({ ok: true, change: 'deleted' })
    expect(await diff('alt.txt', branch, null)).toEqual({ ok: false, reason: 'unlisted' })
    expect(diffCalls()).toEqual([['/repo', 'HEAD', ['alt.txt']]])
  })

  it('liest eine nicht verfolgte Datei selbst, ohne git diff', async () => {
    const { diff, diffCalls, files } = setup()
    files.starts[`${WORKTREE}/lose ö.txt`] = { text: 'neu\n', truncated: false }
    expect(await diff('lose ö.txt', uncommitted)).toMatchObject({
      ok: true,
      change: 'untracked',
      patch: '@@ -0,0 +1,1 @@\n+neu\n',
      truncated: false
    })
    files.starts[`${WORKTREE}/lose ö.txt`] = { text: 'neu\n', truncated: true }
    expect(await diff('lose ö.txt', uncommitted)).toMatchObject({ truncated: true })
    expect(diffCalls()).toEqual([])
  })

  it('eine nicht verfolgte Binärdatei liest sich als binär', async () => {
    const { diff, files } = setup()
    files.starts[`${WORKTREE}/lose ö.txt`] = 'binary'
    const read = await diff('lose ö.txt', uncommitted)
    expect(read.ok && diffLinesOf(read.patch)).toEqual({ binary: true, hunks: [] })
  })
})

describe('worktreeDiff nimmt nur Pfade aus der eigenen Liste', () => {
  const outside = [
    '../geheim.txt',
    '/etc/passwd',
    'C:\\Windows\\win.ini',
    'neu/../../geheim.txt',
    './alt.txt',
    'alt.txt/',
    'ALT.TXT',
    ':(top)',
    '.',
    '--output=/tmp/x',
    'fehlt.txt'
  ]
  it.each(outside.flatMap((path) => [branch, uncommitted].map((one) => [path, one.kind, one] as const)))(
    '%s (%s): kein git diff, keine Datei gelesen',
    async (path, _kind, comparison) => {
      const { diff, diffCalls, files } = setup()
      expect(await diff(path, comparison)).toEqual({ ok: false, reason: 'unlisted' })
      expect(diffCalls()).toEqual([])
      expect(files.reads).toEqual([])
    }
  )

  it('jede Liste gilt nur für ihren Vergleich', async () => {
    const { diff, files } = setup()
    expect(await diff('lose ö.txt', branch)).toEqual({ ok: false, reason: 'unlisted' })
    expect(await diff('weg.txt', uncommitted)).toEqual({ ok: false, reason: 'unlisted' })
    expect(files.reads).toEqual([])
  })

  it('ein ganz neuer Ordner hat keinen Diff', async () => {
    const { diff, files } = setup()
    expect(await diff('unverfolgt/', uncommitted)).toEqual({ ok: false, reason: 'unlisted' })
    expect(await diff('unverfolgt/a.txt', uncommitted)).toEqual({ ok: false, reason: 'unlisted' })
    expect(files.reads).toEqual([])
  })

  it('eine Datei hinter der Grenze der Liste zählt nicht dazu', async () => {
    const names = Array.from({ length: MAX_DETAIL_FILES + 1 }, (_, index) => `f${index}`)
    const run = gitOutput(
      names.map((name) => `:000000 100644 0000000 6772730 A\0${name}\0`).join('') +
        names.map((name) => `1\t0\t${name}\0`).join('')
    )
    const { diff } = setup({ changedFiles: run })
    expect(await diff(names[MAX_DETAIL_FILES - 1]!, branch)).toMatchObject({ ok: true })
    expect(await diff(names[MAX_DETAIL_FILES]!, branch)).toEqual({ ok: false, reason: 'unlisted' })
  })

  it('ein fremder Ordner ist kein Worktree', async () => {
    const { diff, diffCalls } = setup()
    expect(await diff('alt.txt', uncommitted, '/etc')).toEqual({ ok: false, reason: 'unknown' })
    expect(await diff('alt.txt', branch, '/repo')).toEqual({ ok: false, reason: 'unknown' })
    expect(diffCalls()).toEqual([])
  })

  it('führt die gelistete Datei hinaus, sagt der Port nichts: `unreadable`', async () => {
    const { diff, files } = setup()
    expect(await diff('lose ö.txt', uncommitted)).toEqual({ ok: false, reason: 'unreadable' })
    expect(files.reads).toEqual([`${WORKTREE}/lose ö.txt`])
  })
})

describe('worktreeDiff: sagt Git nichts Lesbares', () => {
  const failed = { stdout: '', stderr: 'fatal', exitCode: 128 }
  it.each([
    ['die Liste der Dateien', { changedFiles: failed }, 'alt.txt', branch],
    ['der Status', { status: failed }, 'alt.txt', uncommitted],
    ['der Diff', { fileDiff: failed }, 'alt.txt', branch],
    ['der Diff gegen HEAD', { fileDiff: failed }, 'alt.txt', uncommitted],
    ['kein Git', { fileDiff: { reason: 'missing' } as GitRun }, 'alt.txt', branch]
  ] as const)('%s: `git`', async (_name, answers, path, comparison) => {
    expect(await setup(answers).diff(path, comparison)).toEqual({ ok: false, reason: 'git' })
  })
})
