import { contextStore } from '@src/main/adapters/ollama/context-store'
import { ollamaHttp } from '@src/main/adapters/ollama/http'
import { ollamaProvider } from '@src/main/adapters/ollama/provider'
import { providerConformance } from '@tests/agent-providers/conformance'
import { ollamaConformance } from '@tests/agent-providers/ollama-conformance'
import { fakeToolRegistry } from '@tests/fakes/local-tools'
import { fakeOllamaApi } from '@tests/fakes/ollama-api'
import { closedPort, startOllamaServer } from '@tests/fakes/ollama-server'

ollamaConformance('Ollama-Adapter gegen den Fake-Server', async ({ stopped, ...options }) => {
  if (stopped) {
    const port = await closedPort()
    return { api: ollamaHttp(() => port), close: async () => undefined }
  }
  const server = await startOllamaServer(options)
  return { api: ollamaHttp(() => server.port), close: server.close }
})

ollamaConformance('Ersatz für den Port', async ({ stopped, ...options }) => ({
  api: fakeOllamaApi({ ...options, state: stopped ? 'stopped' : 'running' }),
  close: async () => undefined
}))

// Mit der Schleife (ollama-integration/06) gilt die allgemeine Prüfung der Chat-Anbieter. Sie öffnet kein Gespräch;
// der Ordner der Kontextdateien bleibt darum leer.
providerConformance(
  'Ollama',
  () =>
    ollamaProvider({
      api: fakeOllamaApi(),
      installed: async () => true,
      chat: {
        store: contextStore('/nicht-geschrieben'),
        files: { readText: async () => ({ reason: 'missing' }) },
        tools: async () => fakeToolRegistry().registry,
        contextLength: () => 8192
      }
    }).instance
)
