/**
 * Gemeinsamer Aufbau der Tests der eigenen Schleife: der Adapter gegen den Fake-Server (echtes HTTP auf
 * `127.0.0.1`), Kontextdateien in einem eigenen temporären Ordner, ein Arbeitsordner mit `AGENTS.md` und
 * `CLAUDE.md`, das Werkzeugregister als Ersatz.
 */
import { mkdtemp, realpath, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { randomUUID } from 'node:crypto'
import * as v from 'valibot'
import { expect, vi } from 'vitest'
import { contextStore } from '@src/main/adapters/ollama/context-store'
import { ollamaHttp } from '@src/main/adapters/ollama/http'
import { ollamaProvider } from '@src/main/adapters/ollama/provider'
import { environmentFiles } from '@src/main/adapters/node-files/text-files'
import { absolutePath } from '@src/shared/brands'
import type { PromptTextOf } from '@src/shared/prompts/text-of'
import type { NativeStart } from '@src/shared/sessions/native-provider'
import type { NativeEvent, NativeSnapshot } from '@src/shared/sessions/native-session'
import { accountId, nativeSessionId, runId } from '@src/shared/sessions/native-values'
import type { ToolRegistry, ToolRun } from '@src/main/ports/local-tools'
import { fakeToolRegistry } from '@tests/fakes/local-tools'
import { startOllamaServer, type OllamaServerOptions } from '@tests/fakes/ollama-server'

export const local = v.parse(accountId, 'local')
const cleanup: (() => Promise<unknown>)[] = []

/**
 * Rückwärts und nacheinander: erst die Sessions, die beim Schließen noch ihre Kontextdatei schreiben, dann der Server,
 * zuletzt die Ordner. Gleichzeitig fände `rm` einen Ordner, in den gerade geschrieben wird (`ENOTEMPTY`).
 */
export async function cleanUp() {
  for (const step of cleanup.splice(0).reverse()) await step()
}

export async function folders() {
  const data = await mkdtemp(join(tmpdir(), 'ollama-context-'))
  // Aufgelöst wie eine geöffnete Umgebung (`realpath` in `open-environment.ts`): Unter macOS liegt `tmpdir()` hinter
  // dem Verweis `/var` → `/private/var`, unter Windows steht dort ein kurzer Name (`RUNNER~1`). Der Datei-Port nimmt
  // nur Einträge, die nach dem Auflösen im Ordner liegen, wie er dasteht.
  const project = await realpath(await mkdtemp(join(tmpdir(), 'ollama-project-')))
  await writeFile(join(project, 'AGENTS.md'), 'Regel aus AGENTS: kurz antworten.')
  await writeFile(join(project, 'CLAUDE.md'), 'Regel aus CLAUDE: nie lesen.')
  cleanup.push(
    () => rm(data, { recursive: true, force: true }),
    () => rm(project, { recursive: true, force: true })
  )
  return { data, cwd: absolutePath(project) }
}

export async function server(options: OllamaServerOptions = {}) {
  const started = await startOllamaServer(options)
  cleanup.push(started.close)
  return started
}

/**
 * Ein Anbieter mit Sitzungen; mehrere teilen sich Server und Ordner wie nach einem Neustart. `registry`: ein anderes
 * Register je Lauf statt des Ersatzes (ollama-integration/10).
 */
export function provider(
  port: number,
  data: string,
  contextLength = 8192,
  registry?: (run: ToolRun) => Promise<ToolRegistry>,
  promptText?: PromptTextOf
) {
  const tools = fakeToolRegistry()
  // Jeder Lauf, für den die Schleife ihr Register baut, und das Ende jeder Session (ollama-integration/11).
  const runs: ToolRun[] = []
  const ended = vi.fn()
  const made = ollamaProvider({
    api: ollamaHttp(() => port),
    installed: async () => true,
    chat: {
      store: contextStore(data),
      files: environmentFiles,
      tools:
        registry ??
        (async (run) => {
          runs.push(run)
          return tools.registry
        }),
      contextLength: () => contextLength,
      ended,
      promptText
    }
  })
  cleanup.push(made.dispose)
  return { ...made, native: made.instance.native!, tools, runs, ended }
}

export function newSession() {
  return v.parse(nativeSessionId, randomUUID())
}

export function startInput(
  sessionId: NativeSnapshot['sessionId'],
  cwd: ReturnType<typeof absolutePath>,
  prompt: string,
  options: Partial<NativeStart['config']> = {}
): NativeStart {
  return {
    sessionId,
    runId: v.parse(runId, randomUUID()),
    config: { model: 'qwen3:1.7b', effort: null, profile: 'approval', cwd, ...options },
    prompt,
    references: []
  }
}

/** Die Ereignisse einer Session und das Warten auf das Ende des Laufs. */
export function recorder() {
  const events: NativeEvent[] = []
  const emit = (event: NativeEvent) => events.push(event)
  const ended = (run: string) =>
    vi.waitFor(
      () => {
        const end = events.find(
          (event) =>
            'runId' in event && event.runId === run && ['completed', 'interrupted', 'failed'].includes(event.kind)
        )
        expect(end).toBeDefined()
        return end!
      },
      { timeout: 5000 }
    )
  const kinds = () => events.map((event) => event.kind)
  return { events, emit, ended, kinds }
}

type Body = Record<string, unknown> & { messages: { role: string; content: string; [key: string]: unknown }[] }
export function chatBodies(requests: { path: string; body: unknown }[]): Body[] {
  return requests.filter((item) => item.path === '/api/chat').map((item) => item.body as Body)
}
