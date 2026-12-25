import { jsonProviderProfile } from '@src/main/adapters/app-data/provider-profile'
import { memoryAppData } from '@tests/fakes/app-data'
import { describe, expect, it, vi } from 'vitest'
import { absolutePath } from '@src/shared/brands'
import { providers } from '@src/shared/contract/providers'
import { createProviderRegistry, createProviderPreferences } from '@src/main/providers'
import { targets } from '@src/shared/provider-settings'
import { routeProviders } from '@src/main/ipc/routes/providers'
import { createConnectionScopes } from '@src/main/page/connection-scope'
import { windowConnectionId, type WindowConnection as Page } from '@src/main/ports/connection'
import { fakeNativeProvider } from '@tests/fakes/native-agent-provider'
import { routeHarness } from '@tests/support/route-harness'
import { fakePage } from '@tests/fakes/connection'

const target = { instanceId: 'test', kind: 'native' } as const
const options = { model: 'm', effort: 'low', profile: 'read-only' } as const
function setup() {
  const page = { ...fakePage(1), isClosed: () => false, isLoading: () => false, isCrashed: () => false, send: vi.fn() }
  const scopes = createConnectionScopes(vi.fn())
  const environmentOf = vi.fn(() => ({ path: absolutePath('/a'), name: 'A' }))
  const native = fakeNativeProvider()
  const capabilities = vi.spyOn(native, 'capabilities').mockResolvedValue({
    value: {
      version: '1',
      models: [{ id: 'm', efforts: ['low'], defaultEffort: null }],
      profiles: ['read-only', 'approval'],
      features: { stream: 'confirmed', sandbox: 'confirmed', 'command-approval': 'unconfirmed' }
    }
  })
  const registry = createProviderRegistry()
  registry.register({ instanceId: 'test', native })
  const { call } = routeHarness<Page>((router) => routeProviders(router, registry, { environmentOf }, scopes.scopeOf))
  return { call, page, registry, native, capabilities, environmentOf }
}

describe('Angebote am Router', () => {
  it('nennt weitere Konten noch nicht als Ziel, sie kommen mit der Kontowahl (mehrere-konten/04, 08)', async () => {
    const { call, page, registry, native } = setup()
    registry.register({ instanceId: 'claude:8d5f3b8e-6a3c-4f43-9d0b-0f6f8f5a1c11', native })
    expect(await call(providers.targets, undefined, page)).toEqual([target])
  })

  it('bietet Dateifreigaben bei gesperrter Shell an und sperrt sie bei ungeklärter Befehlsfreigabe', async () => {
    const { call, page, capabilities } = setup()
    const input = { ...target, options: { ...options, profile: 'approval' as const } }
    for (const commands of ['unsupported', 'unconfirmed'] as const) {
      capabilities.mockResolvedValueOnce({
        value: {
          version: '1',
          models: [{ id: 'm', efforts: ['low'], defaultEffort: null }],
          profiles: ['read-only', 'approval'],
          features: {
            stream: 'confirmed',
            sandbox: 'confirmed',
            'file-approval': 'confirmed',
            'command-approval': commands
          }
        }
      })
      const offer = await call(providers.offer, input, page)
      if (commands === 'unsupported')
        expect(offer).toMatchObject({ value: { options: { profiles: ['read-only', 'approval'] } } })
      else expect(offer).toEqual({ reason: 'invalid-options' })
    }
  })

  it('trennt werkzeugloses Lesen von bestätigtem Schreibzugriff auf den Arbeitsordner', async () => {
    const { call, page, capabilities } = setup()
    const models = [{ id: 'm', efforts: ['low'], defaultEffort: null }]
    capabilities.mockResolvedValue({
      value: {
        version: '1',
        models,
        profiles: ['read-only', 'workspace'],
        features: { stream: 'confirmed', 'no-tools': 'confirmed' }
      }
    })
    expect(await call(providers.offer, target, page)).toMatchObject({ value: { options: { profiles: ['read-only'] } } })
    const workspace = { ...target, options: { ...options, profile: 'workspace' as const } }
    expect(await call(providers.offer, workspace, page)).toEqual({ reason: 'invalid-options' })
    capabilities.mockResolvedValue({
      value: {
        version: '1',
        models,
        profiles: ['read-only', 'workspace', 'approval'],
        features: { stream: 'confirmed', sandbox: 'confirmed', 'workspace-write': 'confirmed' }
      }
    })
    expect(await call(providers.offer, workspace, page)).toMatchObject({
      value: { options: { profiles: ['read-only', 'workspace'] } }
    })
  })

  it('meldet nur gespeicherte Änderungen und lässt einen veralteten zweiten Entwurf nicht zu', async () => {
    const changed = vi.fn()
    const preferences = createProviderPreferences(
      jsonProviderProfile(memoryAppData().appData, 'posix'),
      () => targets.background,
      () => Object.values(targets)
    )
    const { page, registry, environmentOf } = setup()
    const scope = createConnectionScopes(vi.fn())
    const { call } = routeHarness<Page>((router) =>
      routeProviders(router, registry, { environmentOf }, scope.scopeOf, undefined, preferences, changed)
    )
    const initial = await call(providers.preferences, undefined, page)
    if ('reason' in initial) throw Error(initial.reason)
    const { last: _last, file: _file, ...expected } = initial.value
    const input = { ...expected, expected, remember: true, confirm: false }
    expect(await call(providers.savePreferences, input, page)).toMatchObject({ value: { remember: true } })
    expect(await call(providers.remember, targets.chat, page)).toMatchObject({ value: { last: targets.chat } })
    expect(await call(providers.savePreferences, input, { ...page, id: windowConnectionId(2), pageId: 2 })).toEqual({
      reason: 'stale'
    })
    expect(await call(providers.savePreferences, input, { ...page, isClosed: () => true })).toEqual({
      reason: 'unavailable'
    })
    expect(changed).toHaveBeenCalledOnce()
    scope.dispose()
  })

  it('verweigert das Speichern ohne eingerichteten Speicher', async () => {
    const { page, call } = setup()
    const fields = {
      primary: targets.background,
      folder: null,
      policy: null,
      remember: false,
      disabled: []
    }
    expect(await call(providers.savePreferences, { ...fields, expected: fields, confirm: false }, page)).toEqual({
      reason: 'unavailable'
    })
  })
  it('führt bei der Aufzählung keine Probe aus und lehnt doppelte Instanzen ab', async () => {
    const { registry, native, call, page, capabilities } = setup()
    expect(registry.register({ instanceId: 'test', native })).toEqual({ reason: 'duplicate-instance' })
    expect(registry.register({ instanceId: ' ', native })).toEqual({ reason: 'invalid-instance' })
    expect(await call(providers.targets, undefined, page)).toEqual([target])
    expect(await call(providers.offer, { ...target, kind: 'terminal' }, page)).toEqual({ reason: 'unknown-target' })
    expect(await call(providers.offer, { ...target, instanceId: 'other' }, page)).toEqual({ reason: 'unknown-target' })
    expect(capabilities).not.toHaveBeenCalled()
  })
  it('prüft Modell, Aufwand und Freigabe und lässt nur bestätigte Aktionen zu', async () => {
    const { call, page } = setup()
    expect(await call(providers.offer, { ...target, options }, page)).toMatchObject({
      value: { target, state: 'ready', actions: ['start'], options: { profiles: ['read-only'] } }
    })
    for (const change of [{ model: 'x' }, { effort: 'high' }, { profile: 'approval' as const }]) {
      expect(await call(providers.offer, { ...target, options: { ...options, ...change } }, page)).toEqual({
        reason: 'invalid-options'
      })
    }
  })
  it('weist fremde Startdaten bereits vor der Probe zurück', async () => {
    const { call, page, capabilities } = setup()
    for (const data of [
      { file: 'foo' },
      { args: [] },
      { env: {} },
      { command: 'x' },
      { cwd: '/other' },
      { threadId: 'x' },
      { token: 'x' }
    ]) {
      await expect(call(providers.offer, { ...target, ...data }, page)).rejects.toThrow()
      await expect(call(providers.offer, { ...target, options: { ...options, ...data } }, page)).rejects.toThrow()
    }
    const mixed = { instanceId: 'test', kind: 'terminal' as const, options }
    await expect(call(providers.offer, mixed, page)).rejects.toThrow()
    expect(capabilities).not.toHaveBeenCalled()
  })
  it('verwirft Antworten nach dem Wechsel der Umgebung und prüft das Fenster', async () => {
    const { call, page, environmentOf } = setup()
    const pending = call(providers.offer, target, page)
    environmentOf.mockReturnValue({ path: absolutePath('/b'), name: 'B' })
    expect(await pending).toEqual({ reason: 'missing-environment' })
    const closed = { ...page, isClosed: () => true }
    expect(await call(providers.targets, undefined, closed)).toEqual([])
    expect(await call(providers.offer, target, closed)).toEqual({ reason: 'missing-environment' })
  })
  it('isoliert hängende und fehlerhafte Proben auch bei gleicher Instanz in zwei Apps', async () => {
    vi.useFakeTimers()
    try {
      const a = setup(),
        b = setup()
      a.capabilities.mockReturnValue(new Promise(() => {}))
      const launch = vi.fn()
      a.registry.register({
        instanceId: 'other',
        native: a.native,
        terminal: { strategy: 'direct', launch, availability: async () => ({ value: { models: [] } }) }
      })
      const pending = a.call(providers.offer, target, a.page)
      const direct = { instanceId: 'other', kind: 'terminal' } as const
      expect(await a.call(providers.targets, undefined, a.page)).toEqual([
        target,
        direct,
        { ...target, instanceId: 'other' }
      ])
      expect(await a.call(providers.offer, direct, a.page)).toMatchObject({ value: { target: direct, state: 'ready' } })
      expect(launch).not.toHaveBeenCalled()
      expect(await b.call(providers.offer, target, b.page)).toMatchObject({ value: { state: 'ready' } })
      b.capabilities.mockRejectedValue(new Error('intern'))
      expect(await b.call(providers.offer, target, b.page)).toEqual({ reason: 'unavailable' })
      await vi.runAllTimersAsync()
      expect(await pending).toEqual({ reason: 'timeout' })
      expect(vi.getTimerCount()).toBe(0)
    } finally {
      vi.useRealTimers()
    }
  })
  it('sperrt fehlerhafte Antworten und fehlende Sicherheitszusagen', async () => {
    const { call, page, capabilities } = setup()
    const result = await capabilities()
    if ('reason' in result) throw new Error(result.reason)
    const forged = { ...result.value, token: 'intern' }
    capabilities.mockResolvedValueOnce({ value: forged })
    expect(await call(providers.offer, target, page)).toEqual({ reason: 'invalid-result' })
    capabilities.mockResolvedValueOnce({ value: { ...result.value, features: { stream: 'confirmed' } } })
    expect(await call(providers.offer, target, page)).toEqual({ reason: 'unsupported' })
    capabilities.mockResolvedValueOnce({ value: { ...result.value, profiles: ['approval'] } })
    expect(await call(providers.offer, target, page)).toEqual({ reason: 'unsupported' })
  })
})
