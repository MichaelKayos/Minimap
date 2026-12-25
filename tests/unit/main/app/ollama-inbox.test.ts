/**
 * Vom Anbieter im Profil bis zum Modell (agent-inbox/61): der Zusammenbau der App meldet Ollama im Register an, die
 * Inbox findet es dort, und ein Auftrag läuft über echtes HTTP mit den echten Werkzeugen.
 */
import { mkdtemp, readdir, readFile, realpath, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { expect, it, onTestFinished } from 'vitest'
import { ollamaParts } from '@src/main/app/ollama-host-parts'
import { environmentFiles } from '@src/main/adapters/node-files/text-files'
import { createInboxThreadWriter } from '@src/main/agent-inbox/thread-writer'
import { createProviderRegistry } from '@src/main/providers'
import { inboxProviderId } from '@src/shared/agent-inbox/model'
import type { TurnEvent } from '@src/shared/agent-provider'
import { absolutePath } from '@src/shared/brands'
import { chatLines, closedPort, startOllamaServer } from '@tests/fakes/ollama-server'
import { sid } from '@tests/fakes/session-id'

async function composed(port: number) {
  const base = await realpath(await mkdtemp(join(tmpdir(), 'minimap-ollama-inbox-')))
  onTestFinished(() => rm(base, { recursive: true, force: true }))
  const values: Record<string, unknown> = { ollamaPort: port, ollamaContexts: {} }
  const settings = () => ({ get: (key: string) => values[key] }) as never
  const foreign = { tools: async () => [], end: async () => {}, dispose: async () => {} } as never
  const runGit = async () => ({ exitCode: 1, stdout: '', stderr: '' }) as never
  const appFiles = { file: (...parts: string[]) => join(base, 'daten', ...parts) }
  const open = () => ollamaParts({ id: 'linux', runGit }, appFiles, settings, undefined, foreign).instance
  const registry = createProviderRegistry()
  registry.register(open())
  return { cwd: absolutePath(base), agent: registry.agent(inboxProviderId('ollama')!)!, restart: open }
}

it('ein Agent mit Ollama schreibt im Ordner und antwortet', async () => {
  const server = await startOllamaServer({
    script: (_request, count) => ({
      lines: count
        ? chatLines({ text: ['{"kind":"reply","body":"Fertig"}'] })
        : chatLines({ calls: [{ name: 'write_file', arguments: { path: 'neu/a.md', content: 'Neu' } }] })
    })
  })
  onTestFinished(() => server.close())
  const { cwd, agent } = await composed(server.port)
  expect(await agent.authStatus()).toBe('signed-in')
  const events: TurnEvent[] = []
  const input = {
    cwd,
    threadId: 'thread',
    agentId: 'agent',
    deliveryId: 'delivery',
    runId: 'run',
    session: { kind: 'new' as const, id: sid('11111111-1111-4111-8111-111111111111') },
    prompt: 'Lege die Datei an.',
    capabilityProfile: 'workspace' as const,
    model: 'qwen3:1.7b',
    deadline: Date.now() + 60_000
  }
  for await (const event of agent.turns!.startTurn(input, new AbortController().signal)) events.push(event)
  expect(events.at(-1)).toMatchObject({ kind: 'result', decision: { kind: 'reply', body: 'Fertig' } })
  expect(await readFile(join(cwd, 'neu', 'a.md'), 'utf8')).toBe('Neu')
})

it('läuft Ollama nicht, ist der Anbieter nicht verfügbar', async () => {
  const { agent } = await composed(await closedPort())
  expect(await agent.authStatus()).toBe('unavailable')
})

it('behält den Verlauf, solange es sein Gespräch gibt, und löscht ihn danach beim Start der App', async () => {
  const server = await startOllamaServer({ script: () => ({ lines: chatLines({ text: ['{"kind":"no_reply"}'] }) }) })
  onTestFinished(() => server.close())
  const { cwd, agent, restart } = await composed(server.port)
  const writer = createInboxThreadWriter(environmentFiles)
  const draft = { body: 'Los', to: ['agent:a'], kind: 'question', expectsResponse: true, references: [] } as const
  const created = await writer.create(cwd, { ...draft, to: [...draft.to], references: [], mode: 'addressed' })
  if ('reason' in created) throw new Error(created.reason)
  const input = {
    ...{ cwd, threadId: created.id, agentId: 'agent', deliveryId: 'delivery', runId: 'run', prompt: 'Los' },
    session: { kind: 'new' as const, id: sid('22222222-2222-4222-8222-222222222222') },
    capabilityProfile: 'read-only' as const,
    model: 'qwen3:1.7b',
    deadline: Date.now() + 60_000
  }
  for await (const _ of agent.turns!.startTurn(input, new AbortController().signal));
  const kept = () => readdir(join(cwd, 'daten', 'ollama-turns'))
  expect(await kept()).toHaveLength(1)
  restart()
  await new Promise((resolve) => setTimeout(resolve, 200))
  expect(await kept()).toHaveLength(1)
  await rm(join(cwd, '.minimap', 'chats', created.id), { recursive: true })
  restart()
  await expect.poll(kept).toEqual([])
})
