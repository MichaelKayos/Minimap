import { expect, it, vi } from 'vitest'
import { gitCliOn } from '@src/main/adapters/git-cli/git-cli'
import { gitRunner } from '@src/main/adapters/platform/git-launch'
import { createGitActions } from '@src/main/git/git-actions'
import { absolutePath } from '@src/shared/brands'
import { fakePtyPort } from '@tests/fakes/pty'

it.each(['Abbruch', 'Austausch'])(
  'P1-E: %s während der ersten Git-Suche verhindert den stillen Schreibzugriff',
  async (how) => {
    let resume!: (name: string) => void
    const find = vi.fn(
      () =>
        new Promise<string>((resolve) => {
          resume = resolve
        })
    )
    const run = vi.fn(async () => ({ exitCode: 0, stdout: '', stderr: '' }))
    let version = 1
    const actions = createGitActions({
      // Den kalten Start des Schreibbefehls getrennt von der lesenden Prüfabfrage testen.
      cli: {
        ...gitCliOn({ runGit: gitRunner(find, run) }),
        effectiveRoot: async (folder) => ({ exitCode: 0, stdout: folder + '\n', stderr: '' })
      },
      files: {
        kind: async (at) => (at === '/repo/.git' ? 'directory' : undefined),
        readText: async () => undefined,
        realPath: async (at) => at,
        directoryId: async (at) => at + version
      },
      visible: { pty: fakePtyPort().port, gitTerminal: async () => undefined },
      refresh: vi.fn(),
      platform: 'posix'
    })
    const caller = { page: 1, requestId: 1, output: vi.fn(), prompt: vi.fn() }
    const stage = () => actions.run(absolutePath('/repo'), { kind: 'stage', paths: ['a'] }, caller)
    const pending = stage()
    await vi.waitFor(() => expect(find).toHaveBeenCalledOnce())
    if (how === 'Abbruch') actions.cancel(1, 1)
    else version++
    resume('git')
    expect(await pending).toEqual({ ok: false, reason: how === 'Abbruch' ? 'cancelled' : 'refused' })
    expect(run).not.toHaveBeenCalled()
    expect(await stage()).toEqual({ ok: true })
    expect(run).toHaveBeenCalledOnce()
    expect(find).toHaveBeenCalledOnce()
  }
)
