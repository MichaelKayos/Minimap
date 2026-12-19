import { describe, expect, it, vi } from 'vitest'
import { ollamaProvider } from '@src/main/adapters/ollama/provider'
import type { OllamaApi } from '@src/main/ports/ollama-api'
import { createProviderRegistry } from '@src/main/providers'
import { targets } from '@src/shared/provider-settings'
import type { OllamaServerOptions } from '@tests/fakes/ollama-server'

export interface OllamaSetup {
  api: OllamaApi
  close(): Promise<void>
}
type Setup = (options: Pick<OllamaServerOptions, 'models'> & { stopped?: boolean }) => Promise<OllamaSetup>

const qwen = { name: 'qwen3:1.7b', size: 1359293444, tools: true, thinking: true, contextLength: 40960 }
const llama = { name: 'llama3.2:1b', size: 1321098329, tools: true, thinking: false, contextLength: 131072 }
const gemma = { name: 'gemma3:1b', size: 806067407, tools: false, thinking: false, contextLength: 32768 }

/**
 * Dieselben Fälle für den Adapter gegen den Fake-Server und für den Port-Ersatz (Rezept „Port mit Adapter“).
 * Die allgemeine Prüfung `providerConformance` mit startbarem Chat steht in
 * `tests/unit/main/adapters/ollama/conformance.test.ts`; dieser Teil prüft Probe, Modelle und Register.
 */
export function ollamaConformance(name: string, setup: Setup) {
  async function using<T>(options: Parameters<Setup>[0], run: (api: OllamaApi) => Promise<T>) {
    const { api, close } = await setup(options)
    try {
      return await run(api)
    } finally {
      await close()
    }
  }

  describe(name, () => {
    it('meldet bereit mit Version, ohne nach der Installation zu suchen', () =>
      using({}, async (api) => {
        const installed = vi.fn(async () => true)
        const { availability, instance } = ollamaProvider({ api, installed })
        expect(await availability()).toEqual({ state: 'ready', version: '0.40.24' })
        expect(await instance.native?.connection()).toEqual({ state: 'ready', subscription: true, accountId: 'local' })
        expect(installed).not.toHaveBeenCalled()
      }))

    it('unterscheidet „läuft nicht“ und „nicht installiert“ am gestoppten Server', () =>
      using({ stopped: true }, async (api) => {
        expect(await api.version()).toEqual({ reason: 'server-unreachable' })
        expect(await api.tags()).toEqual({ reason: 'server-unreachable' })
        const stopped = ollamaProvider({ api, installed: async () => true })
        expect(await stopped.availability()).toEqual({ state: 'not-running' })
        expect(await stopped.instance.native?.connection()).toEqual({
          state: 'unavailable',
          subscription: false,
          reason: 'offline'
        })
        const missing = ollamaProvider({ api, installed: async () => false })
        expect(await missing.availability()).toEqual({ state: 'not-installed' })
        expect(await missing.instance.native?.signIn()).toEqual({
          state: 'missing',
          subscription: false,
          reason: 'not-installed'
        })
      }))

    it('liest alle Modelle mit Werkzeugen, Denken und Kontext laut Modell', () =>
      using({}, async (api) => {
        expect(await ollamaProvider({ api, installed: async () => true }).models()).toEqual({
          value: [gemma, llama, qwen]
        })
        expect(await api.show('nope:1b')).toEqual({ reason: 'model-missing' })
      }))

    it('meldet „keine Modelle“ und „kein Modell mit Werkzeugen“ als Liste, nicht als Fehler (G19)', () =>
      using({ models: 'none' }, async (api) => {
        expect(await ollamaProvider({ api, installed: async () => true }).models()).toEqual({ value: [] })
      }).then(() =>
        using({ models: 'no-tools' }, async (api) => {
          expect(await ollamaProvider({ api, installed: async () => true }).models()).toEqual({ value: [gemma] })
        })
      ))

    it('steht nur als Chat im Register und bietet ohne Gesprächsteile keinen Start an', () =>
      using({}, async (api) => {
        const { instance } = ollamaProvider({ api, installed: async () => true })
        const native = instance.native!
        const spies = [vi.spyOn(native, 'signIn'), vi.spyOn(native, 'open'), vi.spyOn(native, 'start')]
        const registry = createProviderRegistry()
        expect(registry.register(instance)).toEqual({ value: true })
        expect(registry.targets()).toEqual([targets.ollama])
        expect(await registry.offer(targets.ollama)).toEqual({ reason: 'unsupported' })
        expect(await registry.offer({ instanceId: targets.ollama.instanceId, kind: 'terminal' })).toEqual({
          reason: 'unknown-target'
        })
        for (const spy of spies) expect(spy).not.toHaveBeenCalled()
      }))
  })
}
