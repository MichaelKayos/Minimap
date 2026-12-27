import { expect, it, vi } from 'vitest'
import { ollama } from '@src/shared/contract/ollama'
import type { OllamaModel } from '@src/shared/sessions/ollama'
import type { OllamaProbe } from '@src/main/ports/ollama-api'
import { routeOllama } from '@src/main/ipc/routes/ollama'
import { routeHarness } from '@tests/support/route-harness'
import { fakePage } from '@tests/fakes/connection'

const qwen: OllamaModel = { name: 'qwen3:1.7b', size: 1_400_000_000, tools: true, thinking: true, contextLength: 40960 }

function status(probe: OllamaProbe | undefined) {
  const route = routeHarness((router) => routeOllama(router, probe))
  return route.call(ollama.status, undefined, fakePage(1))
}

it('meldet Zustand mit Version und die Modelle, wenn Ollama bereit ist', async () => {
  const probe: OllamaProbe = {
    availability: async () => ({ state: 'ready', version: '0.13.0' }),
    models: async () => ({ value: [qwen] })
  }
  expect(await status(probe)).toEqual({ availability: { state: 'ready', version: '0.13.0' }, models: [qwen] })
})

it('fragt ohne laufenden Server keine Modelle ab', async () => {
  const models = vi.fn(async () => ({ value: [qwen] }))
  expect(await status({ availability: async () => ({ state: 'not-running' }), models })).toEqual({
    availability: { state: 'not-running' },
    models: []
  })
  expect(models).not.toHaveBeenCalled()
})

it('nennt den Grund, wenn nur die Liste scheitert, und ohne Ollama im Zusammenbau „nicht installiert“', async () => {
  const failing: OllamaProbe = {
    availability: async () => ({ state: 'ready', version: '0.13.0' }),
    models: async () => ({ reason: 'server-gone' })
  }
  expect(await status(failing)).toEqual({
    availability: { state: 'ready', version: '0.13.0' },
    models: [],
    modelsReason: 'unreadable'
  })
  expect(await status(undefined)).toEqual({ availability: { state: 'not-installed' }, models: [] })
})

it('liefert den Systemprompt des letzten Laufs einer Session, ohne Lauf oder Ollama `null` (G17)', async () => {
  const sessionId = '75cc9116-cc41-48df-a12e-8daf5cd164a1'
  const probe: OllamaProbe = {
    availability: async () => ({ state: 'ready', version: '0.13.0' }),
    models: async () => ({ value: [] }),
    prompt: (id) => (id === sessionId ? 'Du arbeitest in /repo.' : undefined)
  }
  const call = (target: OllamaProbe | undefined, id: string) =>
    routeHarness((router) => routeOllama(router, target)).call(ollama.prompt, id, fakePage(1))
  expect(await call(probe, sessionId)).toBe('Du arbeitest in /repo.')
  expect(await call(probe, 'a2b2bcfa-161a-4896-ae95-df56a14b722f')).toBeNull()
  expect(await call(undefined, sessionId)).toBeNull()
})
