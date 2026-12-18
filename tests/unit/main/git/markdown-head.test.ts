import { join, resolve } from 'node:path'
import { describe, it, expect } from 'vitest'
import { fakeGitCli, gitOutput } from '@tests/fakes/git-cli'
import { readMarkdownHead } from '@src/main/git/markdown-head'
import { absolutePath } from '@src/shared/brands'

const root = absolutePath(resolve('worktree'))
const files = {
  kind: async (path: string) => (path === join(root, '.git') ? ('file' as const) : undefined),
  readText: async () => 'gitdir: ../repo/.git/worktrees/review'
}
const id = 'a'.repeat(40)
const path = 'Plan.md'
const record = (size: number, mode = '100644') => gitOutput(mode + ' blob ' + id + '    ' + size + '\t' + path + '\0')
describe('Markdown aus dem eigenen HEAD', () => {
  it('fragt nur beim passenden Worktree nach und liest den unveränderlichen Blob', async () => {
    const git = fakeGitCli({ headEntry: record(4), readBlob: gitOutput('A\r\nB') })
    expect(await readMarkdownHead(files, git, root, path)).toEqual({ path, revision: id, text: 'A\nB' })
    expect(git.calls).toEqual([
      { command: 'headEntry', args: [root, path] },
      { command: 'readBlob', args: [root, id] }
    ])
  })
  it('unterscheidet eine neue Datei und fehlendes Git, ohne falsche Texte zu liefern', async () => {
    const git = fakeGitCli({ headEntry: gitOutput('') })
    expect(await readMarkdownHead({ ...files, kind: async () => undefined }, git, root, path)).toEqual({
      reason: 'noRepository'
    })
    expect(await readMarkdownHead(files, git, root, '../Plan.md')).toEqual({ reason: 'unavailable' })
    expect(git.calls).toHaveLength(0)
    expect(await readMarkdownHead(files, git, root, path)).toEqual({ reason: 'untracked' })
    expect(await readMarkdownHead(files, fakeGitCli(), root, path)).toEqual({ reason: 'noGit' })
  })
  it('weist Verweise, falsche Namen, mehrere Treffer und Übergröße vor dem Lesen zurück', async () => {
    for (const result of [
      record(1, '120000'),
      record(1048577),
      gitOutput('100644 blob ' + id + '  3\tB.md\0'),
      gitOutput('100644 blob ' + id + '  3\tPlan.md\0'.repeat(2))
    ]) {
      const git = fakeGitCli({ headEntry: result })
      expect(await readMarkdownHead(files, git, root, path)).toHaveProperty('reason')
      expect(git.calls).toHaveLength(1)
    }
  })
  it('weist Binärdaten auch bei passender Länge zurück', async () => {
    const git = fakeGitCli({ headEntry: record(3), readBlob: gitOutput('a\0b') })
    expect(await readMarkdownHead(files, git, root, path)).toEqual({ reason: 'notText' })
  })
})
