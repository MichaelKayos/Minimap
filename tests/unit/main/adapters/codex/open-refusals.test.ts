import { expect, it, vi } from 'vitest'
import type { CallRefusal } from '@src/shared/cli-calls/types'
import { createCodex } from '@src/main/adapters/codex/provider'
import { open } from './test-server'

const token = async () => ({ token: 'opaque', account: 'one' })

/** Codex, dessen Startdienst den App-Server mit einem Grund abweist. */
function refusing(reason: CallRefusal) {
  return createCodex({
    access: {
      current: token,
      signIn: token,
      cancel: vi.fn(),
      signingIn: () => false,
      signOut: async () => ({ reason: 'signed-out' })
    },
    server: async () => ({
      verified: true,
      version: '0.175.0',
      approval: false,
      workspace: false,
      connect: async () => ({ reason })
    }),
    version: 'version',
    models: async () => ({ value: ['gpt-6.2-sol'] })
  })
}

it.each(['flag-unknown', 'flag-locked', 'program-incompatible', 'not-installed'] as const)(
  'ein Chat von Codex nennt %s beim Öffnen und bei den Fähigkeiten statt einer verlorenen Verbindung (cli-aufrufe/53)',
  async (reason) => {
    const provider = refusing(reason)
    const emit = vi.fn()
    expect(await provider.open(open, emit)).toEqual({ reason })
    expect(await provider.capabilities()).toEqual({ reason })
    expect(emit).not.toHaveBeenCalled()
  }
)
