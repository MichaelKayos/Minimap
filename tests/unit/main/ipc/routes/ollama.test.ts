import { expect, it, onTestFinished, vi } from 'vitest'
import { ollama } from '@src/shared/contract/ollama'
import type { OllamaModel } from '@src/shared/sessions/ollama'
import type { OllamaProbe } from '@src/main/ports/ollama-api'
import type { NativeSessions } from '@src/main/sessions'
import { routeOllama } from '@src/main/ipc/routes/ollama'
import { absolutePath, type AbsolutePath } from '@src/shared/brands'
import { fakePage } from '@tests/fakes/connection'
import { fakeNativeFolders } from '@tests/fakes/native-folders'
import { routeHarness } from '@tests/support/route-harness'
import { nativeComputer, page } from '../../remote-control/native-computer'

const qwen: OllamaModel = { name: 'qwen3:1.7b', size: 1_400_000_000, tools: true, thinking: true, contextLength: 40960 }

function status(probe: OllamaProbe | undefined) {
  const { sessions, registry } = nativeComputer()
  const route = routeHarness((router) => routeOllama(router, probe, sessions, registry))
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

async function openIn(sessions: NativeSessions, root: string) {
  const opened = await sessions.open(absolutePath(root))
  if ('reason' in opened) throw new Error(opened.reason)
  return opened.value.snapshot.sessionId
}

/** Die Route über dem echten Register: `/root` in Fenster 1, `/other` in Fenster 3, Fenster 0 ohne Umgebung. */
function promptSetup(folder?: AbsolutePath) {
  const folders = fakeNativeFolders()
  if (folder) folders.claim = async () => ({ value: { path: folder, key: 'worktree', dispose: () => undefined } })
  const { sessions, registry } = nativeComputer({ folders })
  onTestFinished(() => sessions.dispose())
  const open = (root: string) => openIn(sessions, root)
  const prompt = vi.fn<NonNullable<OllamaProbe['prompt']>>((id) => `Prompt von ${id}`)
  const probe: OllamaProbe = {
    availability: async () => ({ state: 'ready', version: '0.13.0' }),
    models: async () => ({ value: [] }),
    prompt
  }
  const { call } = routeHarness((router) => routeOllama(router, probe, sessions, registry))
  return { sessions, open, prompt, call }
}

it('gibt den Systemprompt einer Session nur an Fenster ihrer Umgebung (kosten/23)', async () => {
  const { open, prompt, call } = promptSetup()
  const own = await open('/root')
  const foreign = await open('/other')
  expect(await call(ollama.prompt, foreign, page(1))).toBeNull()
  expect(await call(ollama.prompt, own, page(3))).toBeNull()
  expect(prompt).not.toHaveBeenCalled()
  expect(await call(ollama.prompt, own, page(1))).toBe(`Prompt von ${own}`)
  expect(await call(ollama.prompt, foreign, page(3))).toBe(`Prompt von ${foreign}`)
})

it('liefert den Systemprompt auch für eine Session der Umgebung, die in einem Worktree arbeitet', async () => {
  const worktree = absolutePath('/worktrees/teil')
  const { sessions, open, call } = promptSetup(worktree)
  const id = await open('/root')
  expect(sessions.find(absolutePath('/root'), id)).toHaveProperty('value.entry.cwd', worktree)
  expect(await call(ollama.prompt, id, page(1))).toBe(`Prompt von ${id}`)
})

it('antwortet einem Fenster ohne Umgebung und einem geschlossenen mit `null`', async () => {
  const { open, prompt, call } = promptSetup()
  const id = await open('/root')
  const closed = fakePage(1)
  closed.close()
  expect(await call(ollama.prompt, id, page(0))).toBeNull()
  expect(await call(ollama.prompt, id, closed)).toBeNull()
  expect(prompt).not.toHaveBeenCalled()
})

it('liefert den Systemprompt des letzten Laufs einer Session, ohne Lauf oder Ollama `null` (G17)', async () => {
  const { sessions, registry } = nativeComputer()
  onTestFinished(() => sessions.dispose())
  const sessionId = await openIn(sessions, '/root')
  const withoutRun = await openIn(sessions, '/root')
  const probe: OllamaProbe = {
    availability: async () => ({ state: 'ready', version: '0.13.0' }),
    models: async () => ({ value: [] }),
    prompt: (id) => (id === sessionId ? 'Du arbeitest in /repo.' : undefined)
  }
  const call = (target: OllamaProbe | undefined, id: string) =>
    routeHarness((router) => routeOllama(router, target, sessions, registry)).call(ollama.prompt, id, fakePage(1))
  expect(await call(probe, sessionId)).toBe('Du arbeitest in /repo.')
  expect(await call(probe, withoutRun)).toBeNull()
  expect(await call(probe, 'a2b2bcfa-161a-4896-ae95-df56a14b722f')).toBeNull()
  expect(await call(undefined, sessionId)).toBeNull()
})
