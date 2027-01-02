import { testPreparation } from '@tests/fakes/terminal-registry'
/** Der Grund des Startdiensts erreicht das Fenster beim direkten Start einer CLI mit seinem Wort (cli-aufrufe/53). */
import { expect, it, vi } from 'vitest'
import * as v from 'valibot'
import { startDirect } from '@src/main/ipc/routes/start-direct'
import type { ShellDependencies } from '@src/main/ipc/routes/shell'
import { createProviderRegistry, createSessionOwnership } from '@src/main/providers'
import type { NativeReason } from '@src/shared/sessions/native-values'
import { CALL_REFUSALS } from '@src/shared/cli-calls/types'
import { shell } from '@src/shared/contract/shell'
import { fakePage } from '@tests/fakes/connection'
import { environment, files } from './shell-environment'

async function start(reason: NativeReason) {
  const providers = createProviderRegistry()
  providers.register({
    instanceId: 'local',
    terminal: {
      strategy: 'direct',
      availability: async () => ({ value: { models: [] } }),
      launch: async () => ({ reason })
    }
  })
  const input = v.parse(shell.startAgent.input, { instanceId: 'local', prompt: '' })
  const openShell = vi.fn()
  const claimWriter = vi.fn(async () => ({ value: { dispose: vi.fn() } }))
  const parts = {
    files,
    registry: { environmentOf: () => environment },
    scopeOf: () => ({ alive: true }),
    terminals: { prepareSession: testPreparation(), openShell, shellsOf: () => [] },
    direct: {
      providers,
      policy: { allows: () => true },
      ownership: createSessionOwnership(),
      nativeSessions: { claimWriter }
    }
  } as unknown as ShellDependencies
  const reply = await startDirect(parts, fakePage(7), input)
  expect(openShell).not.toHaveBeenCalled()
  return v.parse(shell.startAgent.output, reply)
}

it.each(CALL_REFUSALS)('gibt %s des Anbieters an das Fenster weiter', async (reason) => {
  expect(await start(reason)).toEqual({ reason })
})

it('lässt jeden anderen Grund „nicht verfügbar“', async () => {
  expect(await start('wrong-account')).toEqual({ reason: 'unavailable' })
})
