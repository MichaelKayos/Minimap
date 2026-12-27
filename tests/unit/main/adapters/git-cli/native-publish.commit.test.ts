import { it, expect } from 'vitest'
import { readFile, writeFile } from 'node:fs/promises'
import { repository } from './native-publish.testutil'

it(
  'committet ausschließlich die bestätigte Vormerkung und lässt weitere Änderungen liegen',
  { timeout: 60000 },
  async () => {
    const test = await repository()
    try {
      const { status, act, git, file } = test
      const state = await status()
      expect(state).toMatchObject({
        branch: 'feature/topic',
        base: 'main',
        staged: ['name with space.txt'],
        repository: null
      })
      const commit = { action: 'commit', message: 'Fix only this file' }
      await git(['add', '--', 'name with space.txt'])
      expect(await act(state.version, commit)).toEqual({ reason: 'invalid-input' })
      await writeFile(file, 'staged\n')
      await git(['add', '--', 'name with space.txt'])
      await writeFile(file, 'working\n')
      expect(await act(state.version, commit)).toMatchObject({ value: { action: 'commit' } })
      expect((await git(['show', 'HEAD:name with space.txt'])).stdout).toBe('staged\n')
      expect(await readFile(file, 'utf8')).toBe('working\n')
      expect((await status()).comparison?.files).toEqual([{ entry: 'name with space.txt', added: 1, removed: 1 }])
      expect(await act(state.version, commit)).toEqual({ reason: 'invalid-input' })
    } finally {
      await test.dispose()
    }
  }
)

it('erkennt im Chat einen Branchwechsel trotz identischem Elternstand', { timeout: 60000 }, async () => {
  const test = await repository()
  try {
    const { git, status, act, before } = test
    const state = await status()
    before.mockImplementation(async (args) => {
      if (args.includes('commit-tree')) await git(['switch', '-q', 'main'])
    })
    expect(await act(state.version, { action: 'commit', message: 'Test' })).toEqual({ reason: 'invalid-input' })
    expect((await git(['rev-parse', 'main', 'feature/topic'])).stdout.trim().split(/\r?\n/)).toEqual([
      state.head,
      state.head
    ])
    expect((await git(['diff', '--cached', '--name-only'])).stdout.trim()).toBe('name with space.txt')
  } finally {
    await test.dispose()
  }
})

it(
  'lenkt einen bestätigten Commit beim letzten Wechsel von HEAD nie auf den anderen Branch um',
  { timeout: 60000 },
  async () => {
    const test = await repository()
    try {
      const { status, act, git, before } = test
      const state = await status()
      const tree = await git(['write-tree'])
      before.mockImplementation(async (args) => {
        if (args.includes('update-ref')) await git(['symbolic-ref', 'HEAD', 'refs/heads/main'])
      })
      const outcome = await act(state.version, { action: 'commit', message: 'Test' })
      expect(outcome).toHaveProperty('value.action', 'commit')
      expect((await git(['symbolic-ref', 'HEAD'])).stdout.trim()).toBe('refs/heads/main')
      expect((await git(['rev-parse', 'main'])).stdout.trim()).toBe(state.head)
      expect((await git(['rev-parse', 'feature/topic^{tree}'])).stdout).toBe(tree.stdout)
      expect((await git(['rev-parse', 'feature/topic^'])).stdout.trim()).toBe(state.head)
    } finally {
      await test.dispose()
    }
  }
)
