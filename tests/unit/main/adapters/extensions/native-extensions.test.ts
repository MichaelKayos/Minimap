import { it, expect, vi } from 'vitest'
import { mkdtemp, rm, writeFile, mkdir, readFile, realpath } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { createServer } from 'node:http'
import { absolutePath, entryPath } from '@src/shared/brands'
import { environmentFiles } from '@src/main/adapters/node-files/text-files'
import { nativeExtensions } from '@src/main/adapters/extensions'
import { exchange } from '@src/main/adapters/extensions/protocol'
import type { Wire } from '@src/main/adapters/extensions/wire'
import { asObject } from '@src/shared/util/as-object'

const tools = [
  {
    name: 'report',
    description: 'Status',
    inputSchema: { type: 'object', properties: { file: { type: 'string', default: 'secret' } }, required: ['file'] }
  }
]
const hello = { protocolVersion: '2025-11-25', capabilities: { tools: {} } }
const args = { file: 'report.txt' }
const invoke = { name: 'report', json: JSON.stringify(args) }
async function setup(cleanup: (fn: () => Promise<void>) => void) {
  const cwd = absolutePath(await realpath(await mkdtemp(join(tmpdir(), 'extension-'))))
  // Windows kann das Arbeitsverzeichnis des Testservers nach dem Stoppsignal
  // noch kurz sperren. Nur das Entfernen wiederholen, nie den Werkzeugaufruf.
  cleanup(() => rm(cwd, { recursive: true, force: true, maxRetries: 5 }))
  await mkdir(join(cwd, '.codex'))
  const host = { claudeDir: () => cwd, managedSettingsDir: () => cwd }
  const service = nativeExtensions(host, environmentFiles)
  const common = { source: 'project' as const, name: 'demo', model: 'test' }
  async function config(provider: 'claude' | 'codex', server: object | string) {
    const location = provider === 'claude' ? '.mcp.json' : 'config.toml'
    const path = location === '.mcp.json' ? entryPath(location) : entryPath('.codex', location)
    const text = typeof server === 'string' ? server : JSON.stringify({ mcpServers: { demo: server } })
    await writeFile(join(cwd, path), text)
    const read = await environmentFiles.readText(cwd, path)
    if ('reason' in read) throw Error(read.reason)
    return { ...common, location, version: read.version } as const
  }
  const controller = new AbortController()
  return { service, cwd, config, controller, signal: controller.signal, allowed: () => true }
}

it('startet einen lokalen Testserver erst nach Auswahl, schützt die Umgebung und bindet Änderungen an die Freigabe', async ({
  onTestFinished
}) => {
  const { service, cwd, config, signal, allowed } = await setup(onTestFinished)
  const source = join(cwd, 'local.mjs')
  const script = [
    'import {createInterface} from "node:readline"',
    'createInterface({input:process.stdin}).on("line",line=>{',
    'const {id,method,params}=JSON.parse(line); if(!id)return;',
    'const report={type:"text",text:JSON.stringify({cwd:process.cwd(),secret:process.env.DEMO_MCP_SECRET,args:params.arguments})};',
    'const result=method==="initialize"?' +
      JSON.stringify(hello) +
      ':method==="tools/list"?' +
      JSON.stringify({ tools }) +
      ':{content:[report]};',
    'console.log(JSON.stringify({jsonrpc:"2.0",id,result}))})'
  ].join('\n')
  await writeFile(source, script)
  vi.stubEnv('DEMO_MCP_SECRET', 'private')
  try {
    const target = await config('claude', { command: process.execPath, args: ['local.mjs'] })
    const setup = await service.inspect('claude', cwd, target)
    if ('reason' in setup) throw Error(setup.reason)
    expect(setup.command).toContain('local.mjs')
    const request = { signal, allowed, target, provider: 'claude', cwd, fingerprint: setup.fingerprint }
    expect(await service.execute({ ...request, allowed: () => false })).toEqual({ reason: 'denied' })
    const result = await service.execute(request)
    if (!('tools' in result)) throw Error('Kein Katalog')
    expect(result.tools).toEqual([{ name: 'report', description: 'Status', input: 'file* · string' }])
    const call = { ...invoke, digest: result.digest }
    expect(await service.execute({ ...request, call })).toEqual({
      text: JSON.stringify({ cwd, args }),
      failed: false,
      partial: false
    })
    await writeFile(source, script + '\n')
    expect(await service.execute({ ...request, call })).toEqual({ reason: 'changed' })
    expect(await readFile(source, 'utf8')).toBe(script + '\n')
    await config('claude', { command: 'npx', args: ['other'] })
    expect(await service.inspect('claude', cwd, target)).toEqual({ reason: 'changed' })
  } finally {
    vi.unstubAllEnvs()
  }
})
it('spricht mit einem lokalen Codex-Testserver über MCP-Sitzungskennung und SSE, folgt keiner Weiterleitung', async ({
  onTestFinished
}) => {
  const { service, cwd, config, signal, allowed } = await setup(onTestFinished)
  let redirect = false
  const requests: string[] = []
  const server = createServer((req, res) => {
    let body = ''
    req.setEncoding('utf8').on('data', (part) => {
      body += part
    })
    req.on('end', () => {
      const data = asObject(JSON.parse(body))
      const id = data['id']
      const method = String(data['method'])
      requests.push(method)
      if (redirect) {
        res.writeHead(307, { Location: '/other' })
        res.end()
        return
      }
      if (id === 1) res.setHeader('mcp-session-id', 'local')
      else if (req.headers['mcp-session-id'] !== 'local') {
        res.writeHead(403)
        res.end()
        return
      }
      if (method === 'notifications/initialized') {
        res.writeHead(202)
        res.end()
        return
      }
      const result = id === 1 ? hello : id === 2 ? { tools } : { content: [{ type: 'text', text: 'Antwort' }] }
      const text = JSON.stringify({ jsonrpc: '2.0', id, result })
      if (id === 3) {
        res.setHeader('content-type', 'text/event-stream')
        res.end(': open\r\n\r\ndata: ' + text + '\r\n\r\n')
      } else {
        res.setHeader('content-type', 'application/json')
        res.end(text)
      }
    })
  })
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve))
  onTestFinished(() => {
    server.closeAllConnections()
    server.close()
  })
  const address = server.address()
  if (typeof address !== 'object' || !address) throw Error('Adresse fehlt')
  const target = await config('codex', '[mcp_servers.demo]\nurl="http://127.0.0.1:' + address.port + '/mcp"')
  const serverInfo = await service.inspect('codex', cwd, target)
  if ('reason' in serverInfo) throw Error(serverInfo.reason)
  expect(requests).toEqual([])
  const request = { target, cwd, provider: 'codex', signal, allowed, fingerprint: serverInfo.fingerprint }
  const catalog = await service.execute(request)
  if (!('tools' in catalog)) throw Error('Kein Katalog')
  const call = { ...invoke, digest: catalog.digest }
  expect(await service.execute({ ...request, call })).toMatchObject({ text: 'Antwort' })
  expect(requests.filter((row) => row === 'tools/call')).toHaveLength(1)
  redirect = true
  const count = requests.length
  expect(await service.execute(request)).toHaveProperty('reason')
  expect(requests).toHaveLength(count + 1)
})
it('verweigert fremde Ziele, Anmeldedaten, deaktivierte Werkzeuge und Shell-Aufrufe', async ({ onTestFinished }) => {
  const { service, cwd, config } = await setup(onTestFinished)
  for (const server of [
    { url: 'http://127.0.0.1:8080/mcp?token=secret' },
    { url: 'http://example.org:8080/mcp' },
    { url: 'http://127.0.0.1:8080/path/../mcp' },
    { url: 'http://localhost:8080/mcp', headers: { Authorization: 'secret' } },
    { url: 'http://127.0.0.1:8080/mcp', enabled: false },
    { command: 'node', args: ['-e', 'ignored'] },
    { command: 'npm', args: ['install'] },
    { command: './local.cmd' },
    { command: process.execPath, args: ['test.mjs'], env: { API_KEY: 'secret' } }
  ]) {
    const target = await config('claude', server)
    expect(await service.inspect('claude', cwd, target)).toHaveProperty('reason')
    expect(await service.inspect('codex', cwd, target)).toEqual({ reason: 'unsupported' })
  }
  const target = await config('claude', { url: 'http://localhost:9010/mcp' })
  expect(await service.inspect('claude', cwd, target)).toHaveProperty('transport', 'http')
  expect(await service.inspect('claude', cwd, { ...target, source: 'managed' })).toHaveProperty('reason')
})
it('bestätigt das Werkzeug unmittelbar vor der Ausführung und beschränkt die angezeigten Ergebnisse', async () => {
  const invokeRpc = vi.fn().mockResolvedValueOnce(hello).mockResolvedValueOnce(true).mockResolvedValueOnce({ tools })
  const wire: Wire = { exchange: invokeRpc, close: vi.fn() }
  const list = await exchange(wire, () => true)
  if (!('tools' in list)) throw Error('Fehlender Bestand')
  const call = { ...invoke, digest: list.digest }
  const exercise = (catalog: object, result: unknown, allowed = () => true) => {
    const send = vi
      .fn()
      .mockResolvedValueOnce(hello)
      .mockResolvedValueOnce(true)
      .mockResolvedValueOnce(catalog)
      .mockResolvedValueOnce(result)
    return exchange({ ...wire, exchange: send }, allowed, call)
  }
  expect(await exercise({ tools: [] }, {})).toHaveProperty('reason', 'changed')
  expect(await exercise({ tools: [...tools, ...tools] }, {})).toHaveProperty('reason', 'invalid-result')
  expect(await exercise({ tools }, undefined)).toHaveProperty('reason', 'unconfirmed')
  expect(await exercise({ tools }, {}, () => false)).toHaveProperty('reason', 'denied')
  expect(
    await exercise(
      { tools },
      {
        content: [{ type: 'text', text: 'token=private' }, { type: 'text', text: 'ok' }, { type: 'image' }],
        isError: true
      }
    )
  ).toEqual({ text: 'ok', failed: true, partial: true })
  expect(await exercise({ tools }, { content: [{ type: 'text', text: 'x'.repeat(17000) }] })).toMatchObject({
    partial: true
  })
})
