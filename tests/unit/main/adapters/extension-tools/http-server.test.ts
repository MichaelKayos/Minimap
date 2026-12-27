/**
 * Der Server „extensions“ am MCP-Endpunkt (mcp-server/04): ein Client des MCP-SDK über Streamable HTTP am echten
 * HTTP-Host, mit echten Ordnern. Dieselben Werkzeuge wie über stdio; der Ordner kommt aus `X-Minimap-Folder` und muss
 * in einer offenen Umgebung liegen (nach Auflösen von `..` und Links), sonst `folder-missing` oder `folder-not-open`, und
 * nichts wird geschrieben. Die Gurte der einen Erweiterung (erweiterungen Q6, Q36) gelten wie über stdio.
 */
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  realpathSync,
  rmSync,
  symlinkSync,
  writeFileSync
} from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { Client } from '@modelcontextprotocol/sdk/client/index.js'
import { StreamableHTTPClientTransport } from '@modelcontextprotocol/sdk/client/streamableHttp.js'
import { extensionToolsHttpServer } from '@src/main/adapters/extension-tools/http-server'
import { nodeMcpHttpHost } from '@src/main/adapters/mcp-http/http-host'
import { pathPlatformFor } from '@src/shared/path-containment'
import { absolutePath, type AbsolutePath } from '@src/shared/brands'
import { EXTENSION_TOOL_NAMES } from '@src/shared/extension-tools/tools'
import type { McpListening } from '@src/main/ports/mcp-endpoint'
import { extensionToolsServer as stdioServer } from '@tests/support/extension-tools-server'

const template = resolve('packages/extension-api/template')

let root: string
let environment: string
let extension: string
const opened: McpListening[] = []
const clients: Client[] = []

beforeEach(() => {
  root = realpathSync(mkdtempSync(join(tmpdir(), 'minimap-ext-http-')))
  environment = join(root, 'projekt')
  extension = join(environment, '.minimap', 'extensions', 'zaehler')
  mkdirSync(environment, { recursive: true })
})

afterEach(async () => {
  await Promise.all(clients.splice(0).map((client) => client.close()))
  await Promise.all(opened.splice(0).map((listening) => listening.close()))
  rmSync(root, { recursive: true, force: true })
})

/** Der Server mit `environment` als einziger offener Umgebung; die eine Erweiterung ist `folder`. */
async function serve(folder: () => string = () => extension) {
  const asked: string[] = []
  const queries: unknown[] = []
  const handler = extensionToolsHttpServer({
    template,
    environments: () => [absolutePath(environment)],
    platform: pathPlatformFor(process.platform),
    target: (open: AbsolutePath) => ({
      folder: folder(),
      ask: async (op, since) => {
        asked.push(`${open}:${op}`)
        if (since) queries.push(since)
        return { ok: true, result: { id: 'zaehler', state: 'ready' } }
      }
    })
  })
  const bound = await nodeMcpHttpHost().listen(0, { admit: () => ({ server: 'extensions', handler }) })
  if ('reason' in bound) throw new Error(bound.reason)
  opened.push(bound)
  return { port: bound.port, asked, queries }
}

async function connect(port: number, folder?: string) {
  const client = new Client({ name: 'test-client', version: '1.0.0' })
  const headers: Record<string, string> = { authorization: 'Bearer t' }
  if (folder !== undefined) headers['x-minimap-folder'] = folder
  await client.connect(
    new StreamableHTTPClientTransport(new URL(`http://127.0.0.1:${port}/mcp/extensions`), { requestInit: { headers } })
  )
  clients.push(client)
  return client
}

async function call(client: Client, name: string, input: Record<string, unknown> = {}) {
  const result = (await client.callTool({ name, arguments: input })) as {
    isError?: boolean
    content: { text: string }[]
    structuredContent?: Record<string, unknown>
  }
  return { isError: result.isError === true, text: result.content[0]?.text ?? '', structured: result.structuredContent }
}

describe('Werkzeugsatz „extensions“ über HTTP (mcp-server/04)', () => {
  it('nennt dieselben Werkzeuge mit denselben Schemas wie über stdio', async () => {
    const { port } = await serve()
    const client = await connect(port, environment)
    const listed = (await client.listTools()).tools
    // Ohne Hinweise (agenten-zugriff/06): Nur Werkzeuge, die sie angeben, bekommen `annotations`.
    expect(listed.filter((tool) => 'annotations' in tool || 'outputSchema' in tool)).toEqual([])
    const overHttp = listed.map(({ name, description, inputSchema }) => ({
      name,
      description,
      inputSchema
    }))
    const stdio = stdioServer({})
    const { result } = (await stdio.request('tools/list')) as { result: { tools: object[] } }
    await stdio.end()
    expect(overHttp.map(({ name }) => name)).toEqual([...EXTENSION_TOOL_NAMES])
    expect(overHttp).toEqual(result.tools)
    expect(client.getServerVersion()?.name).toBe('minimap-extensions')
  })

  it('ohne Kopfzeile antwortet jedes Werkzeug mit folder-missing und schreibt nichts', async () => {
    const { port, asked } = await serve()
    const client = await connect(port)
    for (const name of EXTENSION_TOOL_NAMES) {
      expect(await call(client, name)).toEqual({
        isError: true,
        text: 'refused: folder-missing',
        structured: { reason: 'folder-missing' }
      })
    }
    expect(existsSync(extension)).toBe(false)
    expect(asked).toEqual([])
  })

  it.each(['${PWD}', '${MINIMAP_FOLDER:-/tmp}'])(
    'eine nicht erweiterte Variable (%s, etwa unter Windows ohne PWD) ist folder-unexpanded',
    async (header) => {
      const { port, asked } = await serve()
      const client = await connect(port, header)
      expect(await call(client, 'extension_status')).toEqual({
        isError: true,
        text: 'refused: folder-unexpanded',
        structured: { reason: 'folder-unexpanded' }
      })
      expect(asked).toEqual([])
    }
  )

  it.each([
    ['ein Ordner, der nicht offen ist', () => join(root, 'anderes')],
    ['ein Pfad mit .., der hinausführt', () => join(environment, '..')],
    ['ein Ordner, den es nicht gibt', () => join(root, 'fehlt')],
    ['ein relativer Pfad', () => 'projekt']
  ])('%s ist folder-not-open, und nichts wird geschrieben', async (_, folder) => {
    mkdirSync(join(root, 'anderes'))
    mkdirSync(join(environment, 'src'))
    const { port, asked } = await serve()
    const client = await connect(port, folder())
    for (const name of EXTENSION_TOOL_NAMES) {
      expect((await call(client, name)).text).toBe('refused: folder-not-open')
    }
    expect(existsSync(join(environment, '.minimap'))).toBe(false)
    expect(readdirSync(join(root, 'anderes'))).toEqual([])
    expect(asked).toEqual([])
  })

  it('ein Pfad mit .., ein Link und ein Ordner in der offenen Umgebung gelten als diese', async () => {
    mkdirSync(join(environment, 'src'))
    symlinkSync(environment, join(root, 'verweis'), 'junction')
    const { port, asked } = await serve()
    for (const folder of [join(environment, 'src', '..'), join(root, 'verweis'), join(environment, 'src')]) {
      const client = await connect(port, folder)
      expect(await call(client, 'extension_status')).toMatchObject({ isError: false })
    }
    expect(asked).toEqual([`${environment}:status`, `${environment}:status`, `${environment}:status`])
  })

  it('events_since fragt den Kern mit Cursor, Namen und where; ein where, das nicht passt, ist invalid-input (architecture/126)', async () => {
    const { port, asked, queries } = await serve()
    const client = await connect(port, environment)
    const query = { cursor: 'b1:4', names: ['git.status-changed'], where: { state: 'conflict' }, limit: 10 }
    expect(await call(client, 'events_since', query)).toMatchObject({ isError: false })
    expect(asked).toEqual([`${environment}:since`])
    expect(queries).toEqual([query])
    for (const bad of [
      { names: ['git.status-changed'], where: { state: 'kaputt' } },
      { names: ['ticket.created'], where: { state: 'conflict' } },
      { names: ['git.status-changed'], where: { state: { prefix: 'c' } } },
      { cursor: '../etc' },
      { limit: 501 }
    ]) {
      expect(await call(client, 'events_since', bad), JSON.stringify(bad)).toEqual({
        isError: true,
        text: 'refused: invalid-input',
        structured: { reason: 'invalid-input' }
      })
    }
    expect(asked).toHaveLength(1)
  })

  it('ein Worktree des Repositorys der Umgebung fragt nach der Erweiterung der offenen Umgebung', async () => {
    const admin = join(environment, '.git', 'worktrees', 'zweig')
    const worktree = join(root, 'zweig')
    mkdirSync(admin, { recursive: true })
    mkdirSync(worktree)
    writeFileSync(join(worktree, '.git'), `gitdir: ${admin}\n`)
    writeFileSync(join(admin, 'commondir'), '../..\n')
    const { port, asked } = await serve()
    const client = await connect(port, worktree)
    expect(await call(client, 'extension_status')).toMatchObject({ isError: false })
    expect(asked).toEqual([`${environment}:status`])
  })

  it('legt die Erweiterung nur in ihrem Ordner an und prüft sie, wie über stdio', async () => {
    const { port } = await serve()
    const client = await connect(port, environment)
    const scaffolded = await call(client, 'scaffold_extension', { name: 'Zähler' })
    expect(scaffolded.structured).toMatchObject({ id: 'zaehler' })
    expect(readdirSync(environment)).toEqual(['.minimap'])
    expect(await call(client, 'scaffold_extension')).toMatchObject({ text: 'refused: exists' })
    expect((await call(client, 'validate_manifest')).structured).toMatchObject({ valid: true, id: 'zaehler' })
    expect(await call(client, 'scaffold_extension', { pfad: '/etc' })).toMatchObject({
      text: 'refused: invalid-input'
    })
    expect(await call(client, 'trust_extension')).toMatchObject({ text: 'refused: unknown-tool' })
  })

  it.each([
    ['unter .claude/', () => join(environment, '.claude', 'zaehler'), 'blocked'],
    ['ohne Kennung als Namen', () => join(environment, '.minimap', 'extensions', 'Nicht Gut'), 'no-folder']
  ])('die Gurte gelten auch über HTTP: ein Ordner %s ist %s', async (_, folder, reason) => {
    const { port } = await serve(folder)
    const client = await connect(port, environment)
    expect(await call(client, 'scaffold_extension')).toMatchObject({ text: `refused: ${reason}` })
    expect(existsSync(folder())).toBe(false)
  })

  it('ohne Entwicklungsordner in der Umgebung sagt jedes Werkzeug not-development-folder', async () => {
    const handler = extensionToolsHttpServer({
      template,
      environments: () => [absolutePath(environment)],
      platform: pathPlatformFor(process.platform),
      target: () => ({ reason: 'not-development-folder' })
    })
    const bound = await nodeMcpHttpHost().listen(0, { admit: () => ({ server: 'extensions', handler }) })
    if ('reason' in bound) throw new Error(bound.reason)
    opened.push(bound)
    const client = await connect(bound.port, environment)
    expect(await call(client, 'scaffold_extension')).toMatchObject({ text: 'refused: not-development-folder' })
    expect(await call(client, 'extension_status')).toMatchObject({ text: 'refused: not-development-folder' })
    expect(existsSync(join(environment, '.minimap'))).toBe(false)
  })
})
