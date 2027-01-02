/** Die zwei festen Werkzeuge des Servers `minimap` (agenten-zugriff/41): Namen, Hinweise, Suche und Anzeige. */
import * as v from 'valibot'
import { describe, expect, it, vi } from 'vitest'
import { AGENT_OPERATIONS } from '@src/shared/agent-api/catalog'
import { defineOperation, toolNameOf, type OperationCatalog } from '@src/shared/agent-api/define-operation'
import { firstSentence, SEARCH_HITS, type searchResult } from '@src/shared/agent-api/catalog-search'
import { answerTool, servedTools, shownTool } from '@src/shared/agent-api/fixed-tools'
import { catalogDescriptionOf, catalogEntryOf, publishedSchemasOf } from '@src/shared/agent-api/mcp-face'
import { isOperationTool, isSessionServerTool, shownToolName } from '@src/shared/agent-api/session-tools'
import { echo, FIXED_TOOLS, follow, peek } from '@tests/support/agent-api-example'

const fixed = servedTools([])

/** `count` Operationen ohne eigenes Werkzeug, die alle auf „many“ passen. */
const many = (count: number, description = 'One of many.'): OperationCatalog =>
  Array.from({ length: count }, (_, index) =>
    defineOperation({
      id: `demo.number${index}`,
      useCase: 'test-the-search',
      access: 'view',
      effect: 'read',
      needsApp: true,
      input: v.object({}),
      output: v.object({}),
      reasons: {},
      description
    })
  )

async function search(catalog: OperationCatalog, input: unknown) {
  const ask = vi.fn(async () => ({ reason: 'operation-failed' }))
  const reply = await answerTool('search-catalog', input, { operations: catalog, available: () => catalog, ask })
  expect(ask).not.toHaveBeenCalled()
  return reply
}
type Found = v.InferOutput<typeof searchResult>
const never = { reason: 'operation-failed' }
const found = async (catalog: OperationCatalog, query: string) =>
  (await search(catalog, { query })).structured['result'] as Found

describe('Namen und Hinweise', () => {
  it('kein Name fällt mit dem einer Operation zusammen, auch wenn ein Anbieter „-“ zu „_“ macht', () => {
    expect(fixed.map(({ name }) => name)).toEqual(FIXED_TOOLS)
    // Der Name einer Operation hat immer einen Unterstrich, die festen haben keinen.
    expect(toolNameOf('a.b')).toContain('_')
    for (const name of FIXED_TOOLS) expect(name).not.toContain('_')
    const flat = (name: string) => name.replaceAll('-', '_')
    const taken = AGENT_OPERATIONS.map(({ id }) => flat(toolNameOf(id)))
    for (const name of FIXED_TOOLS) expect(taken).not.toContain(flat(name))
  })

  it('sind für alle Anbieter gültig: höchstens 64 Zeichen mit Präfix, beginnend mit einem Buchstaben', () => {
    for (const name of FIXED_TOOLS) {
      expect(name).toMatch(/^[a-z][a-z0-9_-]*$/)
      expect(`mcp__minimap__${name}`.length).toBeLessThanOrEqual(64)
    }
  })

  it('nur Durchsuchen liest; Aufrufen kann jede Operation rufen und sagt das', () => {
    const [searching, calling] = fixed
    expect(searching?.annotations).toMatchObject({ readOnlyHint: true, destructiveHint: false })
    expect(calling?.annotations).toMatchObject({ destructiveHint: true, idempotentHint: false })
    expect(calling?.annotations.readOnlyHint).not.toBe(true)
  })

  it('beide Schemas sind Objekte ohne fremde Felder', () => {
    expect(fixed.map(({ inputSchema }) => inputSchema)).toMatchObject([
      { type: 'object', required: ['query'], additionalProperties: false },
      {
        type: 'object',
        required: ['operation'],
        additionalProperties: false,
        properties: { input: { type: 'object' } }
      }
    ])
    for (const { outputSchema } of fixed) expect(outputSchema['type']).toBe('object')
  })

  it('zählen als Werkzeuge des eigenen Servers', () => {
    for (const name of FIXED_TOOLS) {
      expect(isOperationTool(name)).toBe(true)
      expect(isSessionServerTool(`mcp__minimap__${name}`)).toBe(true)
      expect(isSessionServerTool(`mcp__fremd__${name}`)).toBe(false)
    }
  })
})

describe('Durchsuchen', () => {
  const { mcpTool: _, ...plain } = echo

  it('nennt zu einem Wort die passenden mit Kennung, Satz und Recht, ohne Schemas, und wo es die gibt', async () => {
    const catalog = [plain, peek, follow]
    const { operations, total, next, ...rest } = await found(catalog, 'ECHO')
    expect(operations).toEqual([{ id: 'demo.echo', description: 'Echoes the text.', access: 'view' }])
    expect(total).toBe(1)
    expect(next).toContain('{"operation":"catalog.describe","input":{"operation":"<id>"}}')
    expect(rest).toEqual({})
    expect((await found(catalog, 'demo_peek')).operations.map(({ id }) => id)).toEqual(['demo.peek'])
  })

  it('sagt an einem Strom, dass er einer ist: Über MCP läuft er nicht', async () => {
    const [hit] = (await found([plain, follow], 'follow')).operations
    expect(hit).toMatchObject({ id: 'demo.follow', kind: 'stream' })
    expect(fixed[0]!.description).toContain('kind "stream" cannot be called over MCP')
  })

  it('das Werkzeug sagt selbst, wo die Schemas jetzt stehen (agent-experience/03)', () => {
    const [searching, calling] = fixed
    expect(searching!.description).toMatch(
      /no schemas: get the input schema .*`call-operation` and .*`catalog\.describe`/
    )
    expect(calling!.description).toContain('`catalog.describe`')
  })

  it('die mit mehr passenden Wörtern zuerst; ein Wort in der Kennung zählt mehr als eins in der Beschreibung', async () => {
    const named = { ...echo, id: 'window.list' as const, description: 'Lists.' }
    const ids = (await found([peek, follow, named], 'window')).operations.map(({ id }) => id)
    expect(ids).toEqual(['window.list', 'demo.peek'])
    const both = (await found([peek, follow, named], 'follow counter window')).operations.map(({ id }) => id)
    expect(both[0]).toBe('demo.follow')
  })

  it('höchstens zehn; die Zahl aller steht da, und wie man die nächsten bekommt', async () => {
    const catalog = many(SEARCH_HITS + 2)
    const first = await found(catalog, 'many')
    expect(first.operations).toHaveLength(SEARCH_HITS)
    expect(first.total).toBe(12)
    expect(first.next).toContain('2 more: same query with "skip":10')
    const second = (await search(catalog, { query: 'many', skip: 10 })).structured['result'] as Found
    expect(second.operations.map(({ id }) => id)).toEqual(['demo.number10', 'demo.number11'])
    expect(second.next).not.toContain('more')
    const past = (await search(catalog, { query: 'many', skip: 20 })).structured['result'] as Found
    expect(past).toMatchObject({ operations: [], total: 12, next: expect.stringContaining('smaller skip') })
    expect(past).not.toHaveProperty('near')
  })

  it('bleibt auch mit riesigen Beschreibungen knapp', async () => {
    const reply = await search(many(6, 'many '.repeat(10_000)), { query: 'many' })
    expect(reply.isError).toBe(false)
    expect(reply.text.length).toBeLessThan(2_000)
  })

  it('ohne Treffer nennt sie nahe Begriffe, nur aus dem, was der Aufrufer sieht; sonst die Bereiche', async () => {
    const near = async (query: string, available: OperationCatalog = [plain, peek]) => {
      const face = { operations: [plain, peek, follow], available: () => available, ask: async () => never }
      return (await answerTool('search-catalog', { query }, face)).structured['result'] as Found
    }
    expect(await near('echoo')).toMatchObject({ operations: [], total: 0, near: expect.arrayContaining(['echo']) })
    expect((await near('echoing')).near).toEqual(expect.arrayContaining(['echo', 'echoes']))
    expect((await near('folow')).near).toEqual(['demo'])
    expect((await near('folow', [follow])).near).toContain('follow')
    expect((await near('xyz')).near).toEqual(['demo'])
  })

  it.each([
    [{}, { path: '/query', rule: 'required' }],
    [{ query: ' ' }, { path: '/query', rule: 'too_short' }],
    [
      { query: 'x', limit: 3 },
      { path: '/limit', rule: 'unknown_field' }
    ],
    [
      { query: 'x', skip: -1 },
      { path: '/skip', rule: 'out_of_range' }
    ]
  ])('%j ist invalid-input', async (input, detail) => {
    expect((await search([echo], input)).structured).toMatchObject({ reason: 'invalid-input', detail })
  })
})

describe('Durchsuchen im ausgelieferten Katalog (agent-experience/03)', () => {
  const visible = AGENT_OPERATIONS.filter(({ callers }) => callers !== 'human')
  /** Womit Agenten suchen: je Bereich das Wort, dazu übliche Paare aus Tätigkeit und Sache. */
  const QUERIES = [
    ...['ticket', 'board', 'create ticket', 'move ticket', 'session', 'start session', 'read session', 'chat'],
    ...['rename chat', 'workflow', 'start workflow', 'autopilot', 'event', 'subscribe', 'pull request', 'git diff'],
    ...['worktree', 'inbox', 'send message', 'open file', 'view', 'screenshot', 'ecs', 'interactions', 'canvas'],
    'settings'
  ]
  const sizeOf = (value: object) => JSON.stringify(value).length
  const operationOf = (id: string) => visible.find((operation) => operation.id === id)!
  /** Die Treffer, wie die Suche sie bis Fassung 1.25 schickte: mit beiden Schemas. */
  const before = ({ operations }: Found) =>
    sizeOf(operations.map(({ id }) => ({ ...catalogEntryOf(operationOf(id)), ...publishedSchemasOf(operationOf(id)) })))

  it('antwortet im Mittel mit höchstens einem Fünftel der Zeichen; auch mit Beschreibung samt Ausgabe bleibt jede Suche darunter', async () => {
    const sizes = await Promise.all(
      QUERIES.map(async (query) => {
        const answer = await found(visible, query)
        const best = operationOf(answer.operations[0]!.id)
        return {
          query,
          before: before(answer),
          search: sizeOf(answer),
          described: sizeOf({ ...catalogEntryOf(best), ...publishedSchemasOf(best) })
        }
      })
    )
    const sum = (field: 'before' | 'search') => sizes.reduce((all, one) => all + one[field], 0)
    expect(sum('search') * 5).toBeLessThanOrEqual(sum('before'))
    for (const one of sizes) expect(one.search + one.described, one.query).toBeLessThan(one.before)
  })

  it('Satz und Recht sind die aus catalog.list, das auch die CLI ausgibt', async () => {
    const hits = (await Promise.all(QUERIES.map((query) => found(visible, query)))).flatMap((one) => one.operations)
    for (const { id, description, access } of hits) {
      expect(access, id).toBe(operationOf(id).access)
      expect(description, id).toBe(firstSentence(catalogDescriptionOf(AGENT_OPERATIONS, operationOf(id))))
    }
  })

  it('ein Satz endet am Satzende, nie mitten in einer Kennung, und ist höchstens 200 Zeichen lang', () => {
    expect(firstSentence('Runs workflows.list again, e.g. now. Then more.')).toBe(
      'Runs workflows.list again, e.g. now.'
    )
    expect(firstSentence('No end')).toBe('No end')
    expect(firstSentence(`${'wort '.repeat(60)}ende. Neu.`)).toMatch(/wort …$/)
    for (const { id, description } of AGENT_OPERATIONS) {
      const sentence = firstSentence(description)
      expect(sentence.length, id).toBeGreaterThan(10)
      expect(sentence.length, id).toBeLessThanOrEqual(202)
      expect(description.startsWith(sentence.replace(/ …$/, '')), id).toBe(true)
    }
  })
})

describe('Name in Verlauf und Überwachung', () => {
  it('nennt die gerufene Operation, aber nie Text, den der Katalog nicht kennt', () => {
    expect(shownTool([echo], 'call-operation', { operation: 'demo.echo', input: { text: 'geheim' } })).toBe('demo_echo')
    expect(shownTool([echo], 'call-operation', { operation: 'geheim.text' })).toBe('call-operation')
    expect(shownTool([echo], 'call-operation', undefined)).toBe('call-operation')
    expect(shownTool([echo], 'demo_peek', { operation: 'demo.echo' })).toBe('demo_peek')
    expect(shownToolName('mcp__minimap__call-operation', { operation: 'view.show' })).toBe('mcp__minimap__view_show')
    expect(shownToolName('mcp__fremd__call-operation', { operation: 'view.show' })).toBe('mcp__fremd__call-operation')
    expect(shownToolName('Read', { operation: 'view.show' })).toBe('Read')
  })
})
