// Werkzeuge selbst eingetragener MCP-Server im Register (ollama-integration/11, G12, G13, G28): Start erst beim
// ersten Bedarf einer Session, jeder Aufruf fragt, nie mehr Rechte als die Session.
import { createHash } from 'node:crypto'
import { describe, expect, it } from 'vitest'
import { createToolRegistry, foreignServers, type ToolStep } from '@src/main/local-agent'
import { absolutePath } from '@src/shared/brands'
import type { McpServer } from '@src/shared/local-agent/mcp-servers'
import { fakeMcpClients } from '@tests/fakes/mcp-clients'
import { sid } from '@tests/fakes/session-id'

const folder = absolutePath('/arbeit')
const one = sid('11111111-1111-4111-8111-111111111111')
const two = sid('22222222-2222-4222-8222-222222222222')
const http = (name: string): McpServer => ({ name, transport: { type: 'http', url: `http://127.0.0.1/${name}` } })
const schema = { type: 'object', properties: { q: { type: 'string' } } }

function setup(list: McpServer[] = [http('docs'), http('web')]) {
  const fake = fakeMcpClients((server) => [
    { name: 'search', description: `Suche in ${server.name}`, inputSchema: schema },
    { name: 'fail', description: '', inputSchema: { type: 'object' } },
    { name: 'mit.punkt und leer', description: '', inputSchema: { type: 'object' } }
  ])
  const servers = { list }
  const foreign = foreignServers(fake.clients, () => servers.list)
  return { fake, foreign, servers }
}

const hashOf = (name: string) => createHash('sha256').update(name).digest('hex').slice(0, 8)

async function applied(step: ToolStep) {
  if (step.kind !== 'approval') throw new Error('keine Freigabe')
  expect(step.preview).toBeUndefined()
  return step.apply()
}

describe('Fremde MCP-Werkzeuge im Register', () => {
  it('startet erst beim ersten Bedarf einer Session und einmal je Session und Server', async () => {
    const { fake, foreign } = setup()
    expect(fake.started).toEqual([])
    await foreign.tools({ folder, sessionId: one })
    await foreign.tools({ folder, sessionId: one })
    expect(fake.started).toEqual(['docs', 'web'])
    await foreign.tools({ folder, sessionId: two })
    expect(fake.started).toEqual(['docs', 'web', 'docs', 'web'])
  })

  it('nennt jedes Werkzeug <server>__<name>, mit Quelle foreign-mcp, Schema des Servers und immer mit Freigabe', async () => {
    const { foreign } = setup()
    const registry = createToolRegistry(await foreign.tools({ folder, sessionId: one }))
    // Ein geänderter Name trägt die ersten 8 Zeichen von SHA-256 des Originals.
    const suffix = hashOf('mit.punkt und leer')
    expect(registry.list().map(({ name, source, approval }) => [name, source, approval])).toEqual([
      ['docs__search', 'foreign-mcp', 'required'],
      ['docs__fail', 'foreign-mcp', 'required'],
      [`docs__mit_punkt_und_leer_${suffix}`, 'foreign-mcp', 'required'],
      ['web__search', 'foreign-mcp', 'required'],
      ['web__fail', 'foreign-mcp', 'required'],
      [`web__mit_punkt_und_leer_${suffix}`, 'foreign-mcp', 'required']
    ])
    expect(registry.list()[0]).toMatchObject({ description: '[docs] Suche in docs', inputSchema: schema })
  })

  it('ruft erst nach der Freigabe, mit dem Namen des Servers, im Ordner der Session; isError bleibt ein Fehler', async () => {
    const { fake, foreign } = setup()
    const registry = createToolRegistry(await foreign.tools({ folder, sessionId: one }))
    const step = await registry.call('web__search', { q: 'x' }, { folder })
    expect(fake.calls).toEqual([])
    expect(await applied(step)).toEqual({ text: 'web:search' })
    expect(fake.calls).toEqual([{ server: 'web', name: 'search', input: { q: 'x' }, cwd: folder }])
    expect(await applied(await registry.call('docs__fail', {}, { folder }))).toEqual({ text: 'kaputt', failed: true })
    expect(
      await applied(
        await registry.call(`docs__mit_punkt_und_leer_${hashOf('mit.punkt und leer')}`, undefined, { folder })
      )
    ).toEqual({
      text: 'docs:mit.punkt und leer'
    })
    expect(await registry.call('docs__search', 'kein Objekt', { folder })).toEqual({
      kind: 'result',
      result: { reason: 'invalid-input' }
    })
  })

  it('eine Session „nur lesen“ startet keinen Server und bekommt kein fremdes Werkzeug (G28)', async () => {
    const { fake, foreign } = setup()
    expect(await foreign.tools({ folder, sessionId: one, readOnly: true })).toEqual([])
    expect(fake.started).toEqual([])
  })

  it('schließt die Server mit dem Ende der Session; danach ein Aufruf mit Grund, ein neuer Lauf startet neu', async () => {
    const { fake, foreign } = setup()
    const registry = createToolRegistry(await foreign.tools({ folder, sessionId: one }))
    await foreign.tools({ folder, sessionId: two })
    expect(fake.openCount()).toBe(4)
    await foreign.end(one)
    expect(fake.openCount()).toBe(2)
    expect(await applied(await registry.call('docs__search', {}, { folder }))).toEqual({ reason: 'server-exited' })
    await foreign.tools({ folder, sessionId: one })
    expect(fake.openCount()).toBe(4)
    await foreign.dispose()
    expect(fake.openCount()).toBe(0)
  })

  it('ein beendeter oder nicht startender Server fehlt im Lauf und wird beim nächsten Lauf neu gestartet', async () => {
    const { fake, foreign } = setup()
    fake.failing.add('web')
    const first = await foreign.tools({ folder, sessionId: one })
    expect(first.map((tool) => tool.name)).toEqual([
      'docs__search',
      'docs__fail',
      `docs__mit_punkt_und_leer_${hashOf('mit.punkt und leer')}`
    ])
    fake.failing.delete('web')
    fake.exit('docs')
    const second = await foreign.tools({ folder, sessionId: one })
    expect(second.map((tool) => tool.name.split('__')[0])).toEqual(['docs', 'docs', 'docs', 'web', 'web', 'web'])
    expect(fake.started).toEqual(['docs', 'web', 'docs', 'web'])
  })

  it('nimmt eine Session nicht wieder auf, die während des Starts endete, und startet für sie keinen Server', async () => {
    const { fake, foreign } = setup()
    await foreign.tools({ folder, sessionId: two })
    const first = foreign.tools({ folder, sessionId: one })
    await foreign.end(one)
    expect(await first).toEqual([])
    const again = foreign.tools({ folder, sessionId: two })
    await foreign.end(two)
    expect(await again).toEqual([])
    expect(fake.started).toEqual(['docs', 'web'])
    expect(fake.openCount()).toBe(0)
  })

  it('gibt jeder Freigabe den Fingerabdruck des Servereintrags mit; er ändert sich mit dem Eintrag (G35)', async () => {
    const stdio = (args: string[], env?: Record<string, string>): McpServer => ({
      name: 'docs',
      transport: { type: 'stdio', command: 'docs-mcp', args, ...(env && { env }) }
    })
    const entryOf = async (list: McpServer[]) => {
      const { foreign } = setup(list)
      const step = await createToolRegistry(await foreign.tools({ folder, sessionId: one })).call(
        'docs__search',
        {},
        { folder }
      )
      return step.kind === 'approval' ? step.serverEntry : undefined
    }
    const base = await entryOf([stdio(['--a'])])
    expect(base).toMatch(/^[0-9a-f]{12}$/)
    expect(await entryOf([stdio(['--a'])])).toBe(base)
    const changed = [
      await entryOf([stdio(['--b'])]),
      await entryOf([stdio(['--a'], { TOKEN: 'x' })]),
      await entryOf([{ name: 'docs', transport: { type: 'stdio', command: 'other', args: ['--a'] } }]),
      await entryOf([http('docs')])
    ]
    expect(new Set([base, ...changed]).size).toBe(5)
  })

  it('gibt zwei Werkzeugen, die gleich bereinigt würden, je Reihenfolge feste, verschiedene Namen', async () => {
    const names = async (tools: string[]) => {
      const fake = fakeMcpClients(() => tools.map((name) => ({ name, description: '', inputSchema: schema })))
      const listed = await foreignServers(fake.clients, () => [http('docs')]).tools({ folder, sessionId: one })
      return Object.fromEntries(listed.map((tool, index) => [tools[index], tool.name]))
    }
    const long = 'x'.repeat(80)
    const forward = await names(['a.b', 'a_b', long])
    expect(forward['a_b']).toBe('docs__a_b')
    expect(forward['a.b']).toBe(`docs__a_b_${hashOf('a.b')}`)
    expect(forward[long]).toHaveLength(64)
    expect(forward[long]!.endsWith(`_${hashOf(long)}`)).toBe(true)
    expect(await names([long, 'a_b', 'a.b'])).toEqual(forward)
  })

  it('bindet den Fingerabdruck an das Werkzeug: Eine Freigabe des einen deckt nie ein anderes (G35)', async () => {
    const fake = fakeMcpClients(() => ['a.b', 'a_b'].map((name) => ({ name, description: '', inputSchema: schema })))
    const registry = createToolRegistry(
      await foreignServers(fake.clients, () => [http('docs')]).tools({ folder, sessionId: one })
    )
    const entryOf = async (name: string) => {
      const step = await registry.call(name, {}, { folder })
      return step.kind === 'approval' ? step.serverEntry : undefined
    }
    const plain = await entryOf('docs__a_b')
    const dotted = await entryOf(`docs__a_b_${hashOf('a.b')}`)
    expect(plain).toMatch(/^[0-9a-f]{12}$/)
    expect(dotted).toMatch(/^[0-9a-f]{12}$/)
    expect(plain).not.toBe(dotted)
  })

  it('schließt einen Server, der nicht mehr eingetragen ist oder sich geändert hat', async () => {
    const { fake, foreign, servers } = setup()
    await foreign.tools({ folder, sessionId: one })
    servers.list = [{ name: 'docs', transport: { type: 'http', url: 'http://127.0.0.1/neu' } }]
    const tools = await foreign.tools({ folder, sessionId: one })
    expect(fake.openCount()).toBe(1)
    expect(fake.started).toEqual(['docs', 'web', 'docs'])
    expect(tools).toHaveLength(3)
  })
})
