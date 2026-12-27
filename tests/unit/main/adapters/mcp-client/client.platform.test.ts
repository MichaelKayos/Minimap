import { spawn, type ChildProcess } from 'node:child_process'
import {
  chmodSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  realpathSync,
  symlinkSync,
  writeFileSync
} from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeAll, describe, expect, it } from 'vitest'
import { absolutePath } from '@src/shared/brands'
import type { McpServer } from '@src/shared/local-agent/mcp-servers'
import { mcpClients } from '@src/main/adapters/mcp-client'
import type { McpConnection } from '@src/main/ports/mcp-client'

const script = join(import.meta.dirname, '../../../../fakes/mcp-server.mjs')
const folder = absolutePath(realpathSync(mkdtempSync(join(tmpdir(), 'mcp-client-'))))
const stdio = (args: string[] = [], env?: Record<string, string>): McpServer => ({
  name: 'fake',
  transport: { type: 'stdio', command: process.execPath, args: [script, ...args], ...(env && { env }) }
})

const open: McpConnection[] = []
const children: ChildProcess[] = []
afterEach(async () => {
  await Promise.all(open.splice(0).map((item) => item.close()))
  for (const child of children.splice(0)) child.kill()
})

async function connected(server: McpServer, timeouts?: { call?: number }) {
  const reply = await mcpClients({ callTimeout: timeouts?.call }).connect(server, folder)
  if ('reason' in reply) throw Error(reply.reason)
  open.push(reply.value)
  return reply.value
}

describe('MCP-Client über stdio (ollama-integration/11)', () => {
  it('startet den Server im Ordner der Session, mit eigenen Variablen, und listet seine Werkzeuge', async () => {
    const connection = await connected(stdio([], { FAKE_MCP: 'ja' }))
    const tools = await connection.tools()
    expect('value' in tools && tools.value.map((tool) => tool.name)).toEqual([
      'echo',
      'fail',
      'slow',
      'bye',
      'bad',
      'where'
    ])
    expect('value' in tools && tools.value[0]).toEqual({
      name: 'echo',
      description: 'Gibt den Text zurück',
      inputSchema: { type: 'object', properties: { text: { type: 'string' } } }
    })
    expect(await connection.call('where', {})).toEqual({ text: `${folder}|ja` })
  })

  it('gibt Text zurück und macht aus isError einen gemeldeten Fehler', async () => {
    const connection = await connected(stdio())
    expect(await connection.call('echo', { text: 'hallo' })).toEqual({ text: 'hallo' })
    expect(await connection.call('fail', {})).toEqual({ text: 'kaputt', failed: true })
  })

  it('liefert geschlossene Gründe: ungültige Antwort, unbekanntes Werkzeug, Abbruch, Frist', async () => {
    const connection = await connected(stdio(), { call: 300 })
    expect(await connection.call('bad', {})).toEqual({ reason: 'invalid-reply' })
    expect(await connection.call('gibt-es-nicht', {})).toEqual({ text: expect.any(String), failed: true })
    const controller = new AbortController()
    const aborted = connection.call('slow', {}, controller.signal)
    controller.abort()
    expect(await aborted).toEqual({ reason: 'aborted' })
    expect(await connection.call('slow', {})).toEqual({ reason: 'timeout' })
    expect(connection.open()).toBe(true)
  })

  it('meldet einen beendeten Server, auch mitten im Aufruf, und danach ohne neuen Versuch', async () => {
    const connection = await connected(stdio())
    expect(await connection.call('bye', {})).toEqual({ reason: 'server-exited' })
    expect(connection.open()).toBe(false)
    expect(await connection.call('echo', { text: 'x' })).toEqual({ reason: 'server-exited' })
    expect(await connection.tools()).toEqual({ reason: 'server-exited' })
  })

  it('ein Server, der nicht startet, ist nicht verfügbar', async () => {
    expect(await mcpClients().connect(stdio(['--crash']), folder)).toEqual({ reason: 'server-unavailable' })
    const missing: McpServer = { name: 'x', transport: { type: 'stdio', command: join(folder, 'fehlt'), args: [] } }
    expect(await mcpClients().connect(missing, folder)).toEqual({ reason: 'server-unavailable' })
  })

  it('schließen beendet den Prozess; danach ist die Verbindung zu', async () => {
    const connection = await connected(stdio())
    await connection.close()
    await connection.close()
    expect(connection.open()).toBe(false)
    expect(await connection.call('echo', {})).toEqual({ reason: 'server-exited' })
  })
})

describe.skipIf(process.platform === 'win32')('MCP-Client mit dem PATH der Login-Shell (ollama-integration/11)', () => {
  // Nur über den eingegebenen PATH zu finden: `fake-mcp` und das `fake-node`, das es aufruft.
  const bin = join(folder, 'login-bin')
  // Auch eine übersprungene Gruppe wird gesammelt. Den Unix-Link erst vor dem ersten Test anlegen.
  beforeAll(() => {
    mkdirSync(bin)
    symlinkSync(process.execPath, join(bin, 'fake-node'))
    writeFileSync(join(bin, 'fake-mcp'), `#!/bin/sh\nexec fake-node "${script}" "$@"\n`)
    chmodSync(join(bin, 'fake-mcp'), 0o755)
  })
  const bare: McpServer = { name: 'bloß', transport: { type: 'stdio', command: 'fake-mcp', args: [] } }

  it('findet einen bloßen Befehl und seine Helfer im PATH der Login-Shell', async () => {
    const reply = await mcpClients({ loginPath: async () => bin }).connect(bare, folder)
    if ('reason' in reply) throw Error(reply.reason)
    open.push(reply.value)
    expect(await reply.value.call('echo', { text: 'gefunden' })).toEqual({ text: 'gefunden' })
  })

  it('ohne lesbaren PATH bleibt es bei der Vorgabe: der Befehl fehlt, ein absoluter Pfad startet', async () => {
    const failing = mcpClients({ loginPath: () => Promise.reject(Error('keine Shell')) })
    expect(await failing.connect(bare, folder)).toEqual({ reason: 'server-unavailable' })
    const reply = await failing.connect(stdio(), folder)
    if ('reason' in reply) throw Error(reply.reason)
    open.push(reply.value)
    expect(await reply.value.call('echo', { text: 'x' })).toEqual({ text: 'x' })
  })
})

describe('MCP-Client über HTTP (ollama-integration/11)', () => {
  async function httpServer() {
    const portFile = join(folder, `port-${Date.now()}-${Math.random()}`)
    const child = spawn(process.execPath, [script, '--http', portFile], { stdio: 'ignore' })
    children.push(child)
    for (let tries = 0; tries < 200 && !existsSync(portFile); tries++) await new Promise((done) => setTimeout(done, 25))
    const port = readFileSync(portFile, 'utf8')
    return { child, server: { name: 'web', transport: { type: 'http', url: `http://127.0.0.1:${port}/mcp` } } as const }
  }

  it('verbindet sich, listet und ruft Werkzeuge', async () => {
    const { server } = await httpServer()
    const connection = await connected(server)
    const tools = await connection.tools()
    expect('value' in tools && tools.value.length).toBe(6)
    expect(await connection.call('echo', { text: 'über http' })).toEqual({ text: 'über http' })
    expect(await connection.call('fail', {})).toEqual({ text: 'kaputt', failed: true })
  })

  it('ein Server, der nicht antwortet, ist nicht verfügbar', async () => {
    const unreachable: McpServer = { name: 'web', transport: { type: 'http', url: 'http://127.0.0.1:9/mcp' } }
    expect(await mcpClients().connect(unreachable, folder)).toEqual({ reason: 'server-unavailable' })
  })
})
