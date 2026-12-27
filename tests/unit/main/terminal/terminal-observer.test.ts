import { expect, it, vi } from 'vitest'
import { createConnectionScopes } from '@src/main/page/connection-scope'
import { createTerminals } from '@src/main/terminal/terminals'
import { absolutePath } from '@src/shared/brands'
import { fakePtyPort } from '@tests/fakes/pty'
import { log, platform, settle, window } from './terminals.testutil'

it('meldet nur bestätigte Starts und unterscheidet ein schnelles Ende vom Verlust des Helfers', async () => {
  const scopes = createConnectionScopes(vi.fn())
  const command = { file: '/bin/zsh', args: [], env: {}, name: 'zsh' }
  const size = { cols: 80, rows: 24 }
  const ptys = fakePtyPort({ startedAtOnce: false })
  const finish = vi.fn()
  const runtime = vi.fn(() => finish)
  const environment = absolutePath('/projekt')
  const shells = createTerminals({
    attachSession: () => platform.claudeTerminal([]),
    pty: ptys.port,
    log,
    scopeOf: scopes.scopeOf,
    runtime,
    runtimeEnvironment: () => environment
  })
  const owner = window()
  const open = (id: string) => shells.openShell(owner, id, size, { command, cwd: '/anderer-ordner' })
  open('a')
  ptys.last().exit({ kind: 'open-failed', error: 'Fehler' })
  await settle()
  expect(runtime).not.toHaveBeenCalled()
  open('b')
  ptys.last().start()
  ptys.last().exit()
  await settle()
  shells.openShell(owner, 'c', size, { command, cwd: '/anderer-ordner', agent: 'codex' })
  ptys.last().start()
  await settle()
  ptys.port.shutdown()
  scopes.dispose()
  expect(runtime.mock.calls).toEqual([
    [expect.stringMatching(/^t[0-9]+$/), environment, undefined],
    [expect.stringMatching(/^t[0-9]+$/), environment, 'codex']
  ])
  expect(finish.mock.calls).toEqual([['ended'], ['unknown']])
})
