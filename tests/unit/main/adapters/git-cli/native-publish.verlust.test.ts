import { it, expect } from 'vitest'
import { repository } from './native-publish.testutil'

it(
  'erhält bei später Vormerkung und verlorener Antwort den bestätigten Baum und committet nur einmal',
  { timeout: 60000 },
  async () => {
    const test = await repository()
    try {
      const { git, status, act, before, lost } = test
      const state = await status()
      const tree = await git(['write-tree'])
      const commit = { action: 'commit', message: 'Bestätigt' }
      before.mockImplementation(async (args) => {
        if (args.includes('update-ref')) await git(['add', '--', 'name with space.txt'])
      })
      lost.mockImplementation((args) => args.includes('update-ref'))
      expect(await act(state.version, commit)).toEqual({ reason: 'failed' })
      expect((await git(['rev-parse', 'HEAD^{tree}'])).stdout).toBe(tree.stdout)
      expect((await git(['show', ':name with space.txt'])).stdout).toBe('working\n')
      expect(await act(state.version, commit)).toEqual({ reason: 'invalid-input' })
      expect((await git(['rev-list', '--count', 'HEAD'])).stdout.trim()).toBe('2')
    } finally {
      await test.dispose()
    }
  }
)
