import { expect, it, vi } from 'vitest'
import { createAccountInstances } from '@src/main/app/account-instances'
import type { AccountAgent } from '@src/main/app/app-parts'
import { createProviderRegistry } from '@src/main/providers'
import type { AccountPlace } from '@src/main/ports/agent-cli'
import { fakeNativeProvider } from '@tests/fakes/native-agent-provider'

const id = 'claude:8d5f3b8e-6a3c-4f43-9d0b-0f6f8f5a1c11'
const work = { id, folder: '/home/a/.claude-arbeit' } as AccountPlace

const window = { used: 40, minutes: 300, resetsAt: null, reportedAt: 1 }

function setup() {
  const registry = createProviderRegistry()
  const dispose = vi.fn()
  const agentFor = vi.fn(
    (account: AccountPlace) =>
      ({ id: account.id, sessions: {}, preferences: {}, authStatus: async () => 'ready' }) as unknown as AccountAgent
  )
  const chatFor = vi.fn((account: AccountPlace) => ({ ...fakeNativeProvider('complete', account.id), dispose }))
  const quotaFor = vi.fn((account: string) => ({ id: account, read: async () => [window] }))
  const instances = createAccountInstances(registry, () => ({ state: 'checking' }), agentFor, chatFor, quotaFor)
  return { registry, dispose, agentFor, chatFor, instances }
}

it('meldet ein weiteres Konto mit Terminal und Chat an und nach dem Entfernen wieder ab, ohne Neustart', () => {
  const { registry, dispose, agentFor, chatFor, instances } = setup()
  instances.sync([work])
  expect(registry.targets()).toEqual([
    { instanceId: id, kind: 'terminal' },
    { instanceId: id, kind: 'native' }
  ])
  expect(agentFor.mock.calls[0]?.[0]).toMatchObject({ id, folder: '/home/a/.claude-arbeit' })
  expect(chatFor).toHaveBeenCalledOnce()
  expect(instances.agentOf(id)?.id).toBe(id)
  // Ein Umbenennen baut nichts neu: Laufende Arbeit behält ihren Anbieter.
  const before = registry.resolve(id)?.native
  instances.sync([work])
  expect(registry.resolve(id)?.native).toBe(before)
  instances.sync([])
  expect(registry.targets()).toEqual([])
  expect(instances.agentOf(id)).toBeUndefined()
  expect(dispose).toHaveBeenCalledOnce()
})

it('meldet das Kontingent eines Kontos mit ihm an und wieder ab (mehrere-konten/09)', async () => {
  const { registry, instances } = setup()
  instances.sync([work])
  const [instance] = await registry.quota.ids()
  expect(instance).toBe(id)
  expect(await registry.quota.read(instance!, 'cached')).toMatchObject({ source: 'account', windows: [window] })
  instances.sync([])
  expect(await registry.quota.ids()).toEqual([])
  expect(await registry.quota.read(instance!, 'cached')).toMatchObject({ source: 'unavailable', windows: [] })
})
