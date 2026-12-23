import { jsonSettings } from '@src/main/adapters/app-data/settings'
import { expect, it, vi } from 'vitest'
import { createSettings, ollamaMcpServers, ollamaSettings } from '@src/main/settings'
import { absolutePath } from '@src/shared/brands'
import { fakeAppData } from '@tests/fakes/app-data'

function settings(stored: Record<string, unknown>) {
  const appData = fakeAppData({ readChecked: () => ({ ok: true, value: stored }) })
  return createSettings({ store: jsonSettings(appData), broadcast: vi.fn(), log: { info: vi.fn(), error: vi.fn() } })
}

it('liest Port und Kontext je Modell bei jedem Aufruf neu (ollama-integration/09)', () => {
  const store = settings({ ollamaPort: 11500, ollamaContexts: { 'qwen3:1.7b': 16384 } })
  const ollama = ollamaSettings(() => store)
  expect(ollama.port()).toBe(11500)
  expect(ollama.contextLength('qwen3:1.7b')).toBe(16384)
  expect(ollama.contextLength('llama3.2:1b')).toBe(8192)
  store.set('ollamaPort', 11600)
  store.set('ollamaContexts', { 'llama3.2:1b': 4096 })
  expect(ollama.port()).toBe(11600)
  expect(ollama.contextLength('llama3.2:1b')).toBe(4096)
})

it('ein gespeicherter Port außerhalb der Grenzen gilt als 11434', () => {
  expect(ollamaSettings(() => settings({ ollamaPort: 0 })).port()).toBe(11434)
})

it('liest die MCP-Server je Ordner bei jedem Aufruf neu, nur aus den eigenen Einstellungen (ollama-integration/11)', () => {
  const docs = { name: 'docs', transport: { type: 'http', url: 'http://127.0.0.1:3000/mcp' } }
  const files = { name: 'files', transport: { type: 'stdio', command: 'node', args: [] } }
  const store = settings({ ollamaMcpServers: [docs], ollamaFolderMcpServers: { '/repo': [files] } })
  const servers = ollamaMcpServers(() => store)
  expect(servers(absolutePath('/repo'))).toEqual([files, docs])
  expect(servers(absolutePath('/anders'))).toEqual([docs])
  store.set('ollamaMcpServers', [])
  expect(servers(absolutePath('/anders'))).toEqual([])
})
