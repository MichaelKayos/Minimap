import { describe, expect, it, vi } from 'vitest'
import { gitCliOn } from '@src/main/adapters/git-cli/git-cli'
import type { HostPlatform } from '@src/main/ports/host-platform'

const ok = { stdout: '', stderr: '', exitCode: 0 }
const A = 'a'.repeat(40)

function cli() {
  const runGit = vi.fn<HostPlatform['runGit']>(async () => ok)
  return { runGit, cli: gitCliOn({ runGit }) }
}

describe('gitCliOn: Stashes lesen (git-integration/10, ADR 0022)', () => {
  it('stashList liest mit festem Format, ohne Sperre, im Hauptordner', async () => {
    const { runGit, cli: git } = cli()
    await git.stashList('/repo')
    expect(runGit).toHaveBeenCalledWith(
      [
        '--no-optional-locks',
        '--no-replace-objects',
        'stash',
        'list',
        '-z',
        '--no-color',
        '--format=%gd%x00%H%x00%P%x00%ct%x00%gs'
      ],
      { cwd: '/repo', timeoutMs: expect.any(Number) }
    )
  })

  it('stashFiles nennt den Stash nur als vollen Hash, ohne Programm aus der Konfiguration', async () => {
    const { runGit, cli: git } = cli()
    await git.stashFiles('/repo', A)
    expect(runGit.mock.calls[0]?.[0]).toEqual([
      '--no-optional-locks',
      '--no-replace-objects',
      'stash',
      'show',
      '--no-color',
      '--no-ext-diff',
      '--no-textconv',
      '-z',
      '--raw',
      '--numstat',
      '-M',
      A
    ])
  })

  it.each(['stash@{0}', '--output=/tmp/x', 'main'])('stashFiles mit „%s“ startet kein git', async (name) => {
    const { runGit, cli: git } = cli()
    expect(await git.stashFiles('/repo', name)).toEqual({ reason: 'refused' })
    expect(runGit).not.toHaveBeenCalled()
  })
})
