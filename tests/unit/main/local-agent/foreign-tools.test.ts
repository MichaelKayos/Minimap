// Werkzeuge selbst eingetragener MCP-Server im Register (ollama-integration/11, G12, G13, G28): Start erst beim
// ersten Bedarf einer Session, jeder Aufruf fragt, nie mehr Rechte als die Session.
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
    expect(registry.list().map(({ name, source, approval }) => [name, source, approval])).toEqual([
      ['docs__search', 'foreign-mcp', 'required'],
      ['docs__fail', 'foreign-mcp', 'required'],
      ['docs__mit_punkt_und_leer', 'foreign-mcp', 'required'],
      ['web__search', 'foreign-mcp', 'required'],
      ['web__fail', 'foreign-mcp', 'required'],
      ['web__mit_punkt_und_leer', 'foreign-mcp', 'required']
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
    expect(await applied(await registry.call('docs__mit_punkt_und_leer', undefined, { folder }))).toEqual({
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
    expect(first.map((tool) => tool.name)).toEqual(['docs__search', 'docs__fail', 'docs__mit_punkt_und_leer'])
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
