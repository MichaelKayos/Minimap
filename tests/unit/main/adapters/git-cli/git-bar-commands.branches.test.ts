import { describe, expect, it, vi } from 'vitest'
import { gitBarCommands } from '@src/main/adapters/git-cli/git-bar-commands'
import { LOCAL_BRANCHES_FORMAT, REMOTE_BRANCHES_FORMAT } from '@src/shared/git/branches'

describe('gitBarCommands: Branches (git-integration/11)', () => {
  it('ruft for-each-ref mit --no-optional-locks und festem Format für lokale und origin-Branches auf', async () => {
    const inRepo = vi.fn(async () => ({ stdout: '', stderr: '', exitCode: 0 }))
    const cli = gitBarCommands(inRepo)

    await cli.localBranches('/repo')
    await cli.remoteBranches('/repo')

    expect(inRepo.mock.calls).toEqual([
      [
        '/repo',
        [
          '--no-optional-locks',
          '--no-replace-objects',
          'for-each-ref',
          '--sort=-committerdate',
          `--format=${LOCAL_BRANCHES_FORMAT}`,
          'refs/heads'
        ]
      ],
      [
        '/repo',
        [
          '--no-optional-locks',
          '--no-replace-objects',
          'for-each-ref',
          '--sort=-committerdate',
          `--format=${REMOTE_BRANCHES_FORMAT}`,
          'refs/remotes/origin'
        ]
      ]
    ])
  })
})
