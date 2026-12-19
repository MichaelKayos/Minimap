/**
 * Der MCP-Prozess „minimap-work-contexts“ (Ticket 69) ohne Modell: `runWorkContextServer` im selben
 * Prozess an der echten Pipe des Adapters, Gateway und Bestand mit fester Uhr. Der Prozess kennt
 * nur Pipe und Token, keinen Bestand.
 */
import { sid } from '@tests/fakes/session-id'
import { existsSync, mkdtempSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join, relative, resolve } from 'node:path'
import { PassThrough } from 'node:stream'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { absolutePath, type AbsolutePath } from '@src/shared/brands'
import { pathPlatformFor } from '@src/shared/path-containment'
import { MCP_PIPE_VARIABLE, MCP_TOKEN_VARIABLE } from '@src/shared/work-contexts/mcp-access'
import { workContextMcpHost } from '@src/main/adapters/work-context-mcp/host'
import { runWorkContextServer } from '@src/main/adapters/work-context-mcp/server-run'
import { createMcpAccess, createWorkContexts, type McpAccess } from '@src/main/work-contexts'
import type { FactFiles } from '@src/main/work-contexts/checkout-facts'
import { memoryWorkContextStore } from '@tests/fakes/work-context-store'

const files: FactFiles = {
  kind: async () => undefined,
  readText: async () => undefined,
  realPath: async (path) => path,
  directoryId: async (path) => 'id:' + path
}
const goal = { id: 'c3a1b2d4-5e6f-4a7b-8c9d-0e1f2a3b4c5d', section: 'goal', text: 'Ziel' }

let folder: string
let env: AbsolutePath
let access: McpAccess
let contextId: string
const inputs: PassThrough[] = []

beforeEach(async () => {
  folder = mkdtempSync(join(tmpdir(), 'minimap-wc-mcp-'))
  env = absolutePath(join(folder, 'projekt'))
  const contexts = createWorkContexts(
    memoryWorkContextStore(() => 1),
    files,
    () => 1
  )
  const made = await contexts.as({ kind: 'user' }).create(env, {
    operationId: crypto.randomUUID(),
    title: 'Stand',
    entries: [goal],
    provenance: { origin: 'user' },
    template: 'feature'
  })
  if (!('value' in made)) throw new Error('kein Stand')
  contextId = made.value.id
  access = createMcpAccess({
    contexts,
    host: workContextMcpHost({
      folder: absolutePath(join(folder, 'configs')),
      packaged: false,
      system: process.platform,
      execPath: process.execPath,
      entry: 'index.js'
    }),
    now: () => 1,
    token: () => crypto.randomUUID(),
    id: () => crypto.randomUUID(),
    platform: pathPlatformFor(process.platform),
    terminalOf: async (environment, session) =>
      session === 't1' ? { instance: 'claude', cwd: environment } : undefined,
    verify: async (_session, ppid) => ppid === 4242
  })
})

afterEach(() => {
  for (const stdin of inputs.splice(0)) stdin.end()
  access.dispose()
  rmSync(folder, { recursive: true, force: true })
})

/** Startet `t1` mit Zugang und liest Pipe und Token aus der geschriebenen Datei für `--mcp-config`. */
async function activated(): Promise<Record<string, string>> {
  const launch = await access.start(env, env)
  if (!launch) throw new Error('nicht gestartet')
  launch.bind(sid('t1'))
  const config = JSON.parse(readFileSync(launch.config, 'utf8')) as {
    mcpServers: Record<string, { command: string; args: string[]; env: Record<string, string> }>
  }
  const server = config.mcpServers['minimap-work-contexts']!
  expect(server.args).toContain('--minimap-mcp-server=work-contexts')
  return server.env
}

/** Startet den MCP-Prozess; `ask` schickt JSON-RPC und wartet auf die Antwort zur ID. */
function serve(variables: Record<string, string | undefined>, ppid = 4242) {
  const stdin = new PassThrough()
  const stdout = new PassThrough()
  inputs.push(stdin)
  const replies = new Map<number, (value: unknown) => void>()
  let buffer = ''
  stdout.setEncoding('utf8')
  stdout.on('data', (chunk: string) => {
    buffer += chunk
    for (let at = buffer.indexOf('\n'); at >= 0; at = buffer.indexOf('\n')) {
      const reply = JSON.parse(buffer.slice(0, at)) as { id: number }
      buffer = buffer.slice(at + 1)
      replies.get(reply.id)?.(reply)
    }
  })
  const done = runWorkContextServer({ env: variables, stdin, stdout, pid: 99, ppid, cwd: env })
  let id = 0
  const ask = (method: string, params: object = {}): Promise<unknown> => {
    id += 1
    const promise = new Promise((resolve) => replies.set(id, resolve))
    stdin.write(`${JSON.stringify({ jsonrpc: '2.0', id, method, params })}\n`)
    return promise
  }
  const init = ask('initialize', {
    protocolVersion: '2025-06-18',
    capabilities: {},
    clientInfo: { name: 'test', version: '1' }
  })
  const call = async (name: string, args: object = {}) => {
    await init
    const { result } = (await ask('tools/call', { name, arguments: args })) as {
      result: { isError: boolean; structuredContent: unknown }
    }
    return result
  }
  return { ask, call, init, done, end: () => stdin.end() }
}

describe('MCP-Prozess der Arbeitsstände (Ticket 69)', () => {
  it('nennt die sechs Werkzeuge ohne `op`, löst ein und reicht Aufrufe an die gemeinsamen Werkzeuge', async () => {
    const variables = await activated()
    const mcp = serve(variables)
    await mcp.init
    const listed = (await mcp.ask('tools/list')) as {
      result: { tools: { name: string; inputSchema: { properties: object; required: string[] } }[] }
    }
    expect(listed.result.tools.map((tool) => tool.name)).toEqual([
      'list_work_contexts',
      'read_work_context',
      'load_work_context',
      'suggest_work_context_change',
      'report_work_context_progress',
      'work_context_history'
    ])
    for (const tool of listed.result.tools) expect(tool.inputSchema.properties).not.toHaveProperty('op')
    const schemas = Object.fromEntries(listed.result.tools.map((tool) => [tool.name, tool.inputSchema])) as Record<
      string,
      { properties: Record<string, unknown>; required: string[] }
    >
    for (const name of Object.keys(schemas).filter((key) => key !== 'list_work_contexts'))
      expect(schemas[name]!.required).toContain('id')
    expect(schemas['suggest_work_context_change']!.required).toEqual(expect.arrayContaining(['base', 'changes']))
    expect(schemas['load_work_context']!.properties).toHaveProperty('revision')
    // Verbunden, aber ohne Freigabe: die zentrale Prüfung lehnt ab.
    expect(await mcp.call('read_work_context', { id: contextId })).toEqual({
      isError: true,
      structuredContent: { reason: 'denied', cause: 'no-grant' },
      content: expect.any(Array)
    })
    expect(variables[MCP_TOKEN_VARIABLE]).toBeUndefined()
    const [binding] = await access.list(env)
    expect(binding).toMatchObject({ state: 'connected' })
    expect(await access.grant(env, contextId, binding!.id, 'target')).toMatchObject({ value: {} })
    expect(await mcp.call('read_work_context', { id: contextId })).toMatchObject({
      isError: false,
      structuredContent: { value: { id: contextId, entries: [goal] } }
    })
    // Endet der Prozess, endet die Bindung.
    mcp.end()
    await mcp.done
    await vi.waitFor(async () => expect(await access.list(env)).toMatchObject([{ state: 'ended' }]))
  })

  it('bleibt ohne Token, ohne Pipe oder mit fremder Herkunft ohne Werkzeugzugang', async () => {
    const variables = await activated()
    expect(await serve({ [MCP_PIPE_VARIABLE]: variables[MCP_PIPE_VARIABLE] }).call('list_work_contexts')).toMatchObject(
      {
        isError: true,
        structuredContent: { reason: 'no-token' }
      }
    )
    expect(await serve({ [MCP_TOKEN_VARIABLE]: 'x' }).call('list_work_contexts')).toMatchObject({
      structuredContent: { reason: 'gateway-unreachable' }
    })
    expect(await serve({ ...variables }, 1).call('list_work_contexts')).toMatchObject({
      structuredContent: { reason: 'unverified' }
    })
    expect(await access.list(env)).toMatchObject([{ state: 'revoked' }])
  })
})

/** Alle Dateien unter `src/`, die ein Einstieg über relative Importe erreicht. */
function reached(entry: string): string[] {
  const seen = new Set<string>()
  const visit = (file: string) => {
    if (seen.has(file)) return
    seen.add(file)
    for (const [, target] of readFileSync(file, 'utf8').matchAll(/from '(\.[^'?]+)/g)) {
      const base = resolve(dirname(file), target!)
      const next = [`${base}.ts`, join(base, 'index.ts')].find((candidate) => existsSync(candidate))
      if (next) visit(next)
    }
  }
  visit(resolve(entry))
  return [...seen].map((file) => relative(resolve('src'), file).replaceAll('\\', '/'))
}

describe('Grenze des MCP-Prozesses (Ticket 69)', () => {
  it('erreicht weder Bestand noch Dienst der Arbeitsstände, nur Pipe, Protokoll und Schemas', () => {
    const files = reached('src/main/adapters/work-context-mcp/server-run.ts')
    expect(files).toContain('main/adapters/studio-tool/pipe-client.ts')
    expect(files.filter((file) => file.startsWith('main/') && !file.startsWith('main/adapters/'))).toEqual([])
    expect(files.filter((file) => /sqlite|work-context-store/.test(file))).toEqual([])
  })
})
