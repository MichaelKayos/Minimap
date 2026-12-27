import { documentWords } from '@tests/support/studio-document'
/**
 * Der MCP-Prozess „studio“ (`--minimap-mcp-server=studio`) nach dem Abschalten des Design-Studios (erweiterungen/36,
 * Kriterium 4): `runStudioServer` im selben Prozess an der echten Pipe des Adapters und am echten Werkzeug. Schaltet
 * das Studio ab, endet das Werkzeug (`dispose`): Ein laufender Prozess bekommt `gateway-gone`, ein neu gestarteter mit
 * derselben Datei `gateway-unreachable`, und `start` gibt keinen neuen Grant. Beide Gründe stehen in der
 * geschlossenen Menge `STUDIO_REFUSALS`.
 */
import { mkdtemp, readFile, realpath, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { PassThrough } from 'node:stream'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { jsonStudio } from '@src/main/adapters/app-data/studio-profile'
import { environmentFiles as files } from '@src/main/adapters/node-files/text-files'
import { studioToolHost } from '@src/main/adapters/studio-tool/host'
import { runStudioServer } from '@src/main/adapters/studio-tool/server-run'
import { createStudioTool, type StudioTool } from '@src/main/studio'
import { absolutePath, type AbsolutePath } from '@src/shared/brands'
import { pathPlatformFor } from '@src/shared/path-containment'
import { STUDIO_REFUSALS } from '@src/shared/studio/studio-refusal'
import { memoryAppData } from '@tests/fakes/app-data'
import { sid } from '@tests/fakes/session-id'

const words = documentWords('de')
const session = sid('11111111-1111-4111-8111-111111111111')

let directory: string
let env: AbsolutePath
let tool: StudioTool
const inputs: PassThrough[] = []

beforeEach(async () => {
  directory = await realpath(await mkdtemp(join(tmpdir(), 'minimap-studio-server-')))
  env = absolutePath(join(directory, 'projekt'))
  tool = createStudioTool({
    host: studioToolHost({
      folder: absolutePath(join(directory, 'configs')),
      packaged: false,
      system: process.platform,
      execPath: process.execPath,
      entry: 'index.js'
    }),
    studioProfile: jsonStudio(memoryAppData().appData),
    files,
    platform: pathPlatformFor(process.platform),
    pidOf: async () => undefined,
    words: () => ({ write: words, known: [words] }),
    log: { error: vi.fn() }
  })
})

afterEach(async () => {
  for (const stdin of inputs.splice(0)) stdin.end()
  tool.dispose()
  await rm(directory, { recursive: true, force: true })
})

/** Die Umgebung des MCP-Prozesses aus der Datei für `--mcp-config`, wie Claude Code sie ihm gibt. */
async function serverEnv(config: string): Promise<Record<string, string | undefined>> {
  const read = JSON.parse(await readFile(config, 'utf8')) as {
    mcpServers: { studio: { env: Record<string, string> } }
  }
  return { ...read.mcpServers.studio.env }
}

/** Startet den MCP-Prozess mit dieser Umgebung; `call` ruft `report_result` und gibt `ok` oder den Text der Abweisung. */
function server(processEnv: Record<string, string | undefined>) {
  const stdin = new PassThrough()
  inputs.push(stdin)
  const replies = new Map<number, (value: unknown) => void>()
  let buffer = ''
  void runStudioServer({
    env: processEnv,
    stdin,
    write(text) {
      buffer += text
      for (let at = buffer.indexOf('\n'); at >= 0; at = buffer.indexOf('\n')) {
        const reply = JSON.parse(buffer.slice(0, at)) as { id: number }
        buffer = buffer.slice(at + 1)
        replies.get(reply.id)?.(reply)
      }
    },
    pid: 99,
    ppid: 4242,
    cwd: env
  })
  let id = 0
  return {
    async call(): Promise<string> {
      id += 1
      const answered = new Promise((done) => replies.set(id, done))
      const params = { name: 'report_result', arguments: { task: 'ho-01m9j8wh4r6m9wcn36' } }
      stdin.write(`${JSON.stringify({ jsonrpc: '2.0', id, method: 'tools/call', params })}\n`)
      const { result } = (await answered) as { result: { isError?: boolean; content: { text: string }[] } }
      return result.isError ? result.content[0]!.text : 'ok'
    }
  }
}

describe('MCP-Server „studio“ nach dem Abschalten (erweiterungen/36, Kriterium 4)', () => {
  it('beide Gründe stehen in der geschlossenen Menge', () => {
    expect(STUDIO_REFUSALS).toContain('gateway-gone')
    expect(STUDIO_REFUSALS).toContain('gateway-unreachable')
  })

  it('ein laufender Prozess bekommt gateway-gone, ein neuer gateway-unreachable, und es gibt keinen neuen Grant', async () => {
    const started = await tool.start(env, env)
    if (!started) throw new Error('kein Start mit Werkzeug')
    started.bind(session)
    const processEnv = await serverEnv(started.config)
    const running = server({ ...processEnv })
    // Vor dem Abschalten erreicht der Aufruf das Gateway: kein Grund des Gateways selbst.
    expect(await running.call()).not.toMatch(/gateway-/)

    tool.dispose()
    await vi.waitFor(async () => expect(await running.call()).toBe('refused: gateway-gone'))
    expect(await server({ ...processEnv }).call()).toBe('refused: gateway-unreachable')
    expect(await tool.start(env, env)).toBeUndefined()
    await tool.wake(session)
    expect(tool.resultWay(session)).toEqual({ kind: 'file', reason: 'unavailable' })
  })

  it('ohne Pipe in der Umgebung gateway-unreachable, ohne Token no-token', async () => {
    const started = await tool.start(env, env)
    if (!started) throw new Error('kein Start mit Werkzeug')
    const { MINIMAP_STUDIO_PIPE: _pipe, ...withoutPipe } = await serverEnv(started.config)
    expect(await server(withoutPipe).call()).toBe('refused: gateway-unreachable')
    expect(await server({}).call()).toBe('refused: no-token')
  })
})
