import { providerConformance } from '@tests/agent-providers/conformance'
import { directProvider } from '@tests/fakes/direct-provider'
import { fakeNativeProvider } from '@tests/fakes/native-agent-provider'
import { codexTerminal } from '@src/main/adapters/codex/terminal'
import { setup } from '../adapters/codex/test-server'
import { createProviderRegistry } from '@src/main/providers'
import { absolutePath } from '@src/shared/brands'
import { expect, it, vi } from 'vitest'

providerConformance('Lokale CLI', directProvider)
providerConformance('CLI mit Modellwahl', (available) => directProvider(available, 'mini'))
providerConformance('Nur Chat', () => ({ instanceId: 'fake', native: fakeNativeProvider() }))

providerConformance('Codex mit Terminal und Chat', (available) => {
  const { provider } = setup(true)
  return {
    instanceId: provider.id,
    native: provider,
    terminal: codexTerminal(
      () => ({ enabled: available }),
      async () => ({ value: 'C:/Programme/codex.exe' }),
      () => ({})
    )
  }
})

it('gibt die angebotene Modellwahl als getrennte Argumente weiter', async () => {
  const { terminal } = directProvider(true, 'mini')
  expect(await terminal.availability()).toMatchObject({ value: { models: [{ id: 'mini', efforts: ['low'] }] } })
  expect(await terminal.launch(absolutePath('/projekt'), { model: 'mini', effort: 'low' })).toMatchObject({
    value: { args: ['--model', 'mini', '--effort', 'low'] }
  })
})

it('prüft den zusätzlichen Chat getrennt und blockiert ihn ohne bestätigte Sandbox', async () => {
  const registry = createProviderRegistry()
  const native = fakeNativeProvider()
  vi.spyOn(native, 'capabilities').mockResolvedValue({
    value: {
      version: '1',
      models: [{ id: 'm', efforts: [], defaultEffort: null }],
      profiles: ['read-only'],
      features: { stream: 'confirmed', sandbox: 'unconfirmed' }
    }
  })
  const signIn = vi.spyOn(native, 'signIn')
  const open = vi.spyOn(native, 'open')
  registry.register({ ...directProvider(true), native })
  expect(registry.targets().map((t) => t.kind)).toEqual(expect.arrayContaining(['terminal', 'native']))
  for (const target of registry.targets()) {
    const result = await registry.offer(target)
    if (target.kind === 'native') expect(result).toEqual({ reason: 'unsupported' })
    else expect(result).toMatchObject({ value: { target, state: 'ready' } })
  }
  expect(signIn).not.toHaveBeenCalled()
  expect(open).not.toHaveBeenCalled()
})
