import { it, vi, expect } from 'vitest'
import { gitBarCommands } from '@src/main/adapters/git-cli/git-bar-commands'
import { repositoryScope } from '@src/shared/git/explore'
it('verweigert freie Ausdrücke, Optionen und ausbrechende Pfade vor dem Start', async () => {
  const run = vi.fn()
  const cli = gitBarCommands(run)
  for (const ref of ['--all', 'foo', 'HEAD~2', 'refs/heads/../test', 'refs/tags/a\0b']) {
    expect(await cli.history('/repo', 5, { ...repositoryScope(), ref })).toEqual({ reason: 'refused' })
    expect(await cli.inspectRepository('/repo', { kind: 'mergeBase', base: 'HEAD', tip: ref })).toEqual({
      reason: 'refused'
    })
  }
  expect(await cli.inspectRepository('/repo', { kind: 'blame', path: '../private', hash: 'a'.repeat(40) })).toEqual({
    reason: 'refused'
  })
  expect(run).not.toHaveBeenCalled()
})
