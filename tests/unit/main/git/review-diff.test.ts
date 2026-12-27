import { expect, it, vi } from 'vitest'
import { reviewPatch, readReviewDiff } from '@src/main/git/review-diff'
import { MAX_PATCH_BYTES, addedFilePatch } from '@src/shared/git/diff-lines'
import { fakeGitCli, gitOutput } from '@tests/fakes/git-cli'
import { fakeWorktreeFiles } from '@tests/fakes/worktree-files'

const large = { reason: 'too-large' }
it('zählt auch den Kopf und jedes UTF-8-Byte bis zur Grenze mit', () => {
  const lines = (n: number) => '@@ -0,0 +1,' + n + ' @@\n' + '+a\n'.repeat(n)
  expect(reviewPatch(lines(4999))).toHaveProperty('hunks.0.lines.length', 4999)
  expect(reviewPatch(lines(5000))).toEqual(large)
  const bytes = addedFilePatch('ä' + 'a'.repeat(MAX_PATCH_BYTES - Buffer.byteLength(addedFilePatch('ä'))))
  expect(reviewPatch(bytes)).toHaveProperty('hunks')
  expect(reviewPatch(bytes.replace('ä', 'äa'))).toEqual(large)
})

it('zeigt keine unvollständigen Abschnitte und keine binären Diffs', () => {
  expect(reviewPatch('@@ -1 +1 @@\n-x\n')).toEqual(large)
  expect(reviewPatch('@@ -1 +1 @@\n-x\n+y')).toEqual(large)
  expect(reviewPatch('Binary files a/f and b/f differ\n')).toEqual({ reason: 'binary' })
})

const input = { path: '/wt', file: 'f', source: 'open' as const }
const renamed = { path: 'f', from: 'alt', change: 'renamed' as const }
const snapshot = {
  branch: 'topic',
  base: 'main',
  id: '/wt',
  files: [{ ...renamed, added: 0, deleted: 0 }],
  uncommitted: [{ ...renamed, staging: 'staged' as const }]
}
function setup() {
  const cli = fakeGitCli({
    branchPatch: gitOutput('rename from alt\nrename to f\n'),
    openPatch: gitOutput('@@ -1 +1 @@\n-x\n+y\n')
  })
  const files = fakeWorktreeFiles('all')
  const readReviewFile = vi.fn(async () => ({ text: 'neu\n' }))
  const sources = { cli, files: { ...files, readReviewFile } }
  return { cli, files, readReviewFile, sources }
}
it('vergleicht eine Umbenennung mit beiden Pfaden am jeweiligen Ort', async () => {
  const { cli, sources } = setup()
  expect(await readReviewDiff('/repo', input, snapshot, sources)).toHaveProperty('hunks.0.lines.length', 2)
  expect(await readReviewDiff('/repo', { ...input, source: 'committed' }, snapshot, sources)).toMatchObject({
    binary: false,
    hunks: []
  })
  expect(cli.calls).toEqual([
    { command: 'openPatch', args: ['/wt', ['f', 'alt']] },
    { command: 'branchPatch', args: ['/repo', 'main', 'topic', ['f', 'alt']] }
  ])
})
it('verweigert fremde Dateien, unsichere Namen und unbekannte Vergleiche vor Git', async () => {
  const { cli, sources } = setup()
  const committed = { ...input, source: 'committed' as const }
  expect(await readReviewDiff('/repo', input, undefined, sources)).toEqual({ reason: 'unknown-worktree' })
  expect(await readReviewDiff('/repo', committed, { ...snapshot, base: null }, sources)).toEqual({
    reason: 'unknown-base'
  })
  for (const bad of [{ branch: '--foo' }, { base: '--foo' }, { files: [{ ...snapshot.files[0]!, from: '../x' }] }]) {
    expect(await readReviewDiff('/repo', committed, { ...snapshot, ...bad }, sources)).toHaveProperty('reason')
  }
  expect(await readReviewDiff('/repo', { ...input, file: 'secret' }, snapshot, sources)).toEqual({
    reason: 'unreadable'
  })
  expect(cli.calls).toEqual([])
})
it('liest nur eine bekannte neue Datei im selben Ordner direkt und ohne Git', async () => {
  const { sources, cli, readReviewFile } = setup()
  const patch = (file: string) =>
    readReviewDiff(
      '/repo',
      { ...input, file },
      { ...snapshot, uncommitted: [{ path: file, from: null, change: 'untracked', staging: 'unstaged' }] },
      sources
    )
  for (const file of ['../secret', '-p', 'C:/secret', '/secret', 'x/', 'x\\..\\secret'])
    expect(await patch(file)).toEqual({ reason: 'unreadable' })
  expect(readReviewFile).not.toHaveBeenCalled()
  expect(await patch('f')).toHaveProperty('hunks.0.lines.0.text', 'neu')
  expect(readReviewFile).toHaveBeenCalledWith('/wt', 'f', MAX_PATCH_BYTES)
  sources.files.directoryId = async () => 'neu'
  expect(await patch('f')).toEqual({ reason: 'unknown-worktree' })
  expect(readReviewFile).toHaveBeenCalledTimes(1)
  expect(cli.calls).toEqual([])
  expect(cli.statusCalls).toEqual([])
})
