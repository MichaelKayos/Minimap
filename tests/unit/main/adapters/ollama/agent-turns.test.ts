/**
 * Agenten-Turns über Ollama (agent-inbox/61): Verlauf, Rechte, Gründe und Entscheidung, mit den echten Werkzeugen in
 * einem echten Ordner. Was für jeden Anbieter gilt, prüft `tests/unit/main/agent-inbox/provider-contract.test.ts`.
 */
import { existsSync } from 'node:fs'
import { mkdir, mkdtemp, readFile, realpath, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import type { TurnEvent, TurnFailureReason, TurnInput } from '@src/shared/agent-provider'
import { absolutePath, sessionIdFrom, type AbsolutePath } from '@src/shared/brands'
import type { OllamaChatRequest, OllamaReason } from '@src/main/ports/ollama-api'
import { fakeOllamaTurns, type OllamaStep } from '@tests/fakes/ollama-turns'

const id = sessionIdFrom('00000000-0000-4000-8000-000000000001')!
const done: OllamaStep = { text: '{"kind":"reply","body":"Fertig"}' }
const call = (name: string, input: Record<string, unknown>): OllamaStep => ({ calls: [{ name, arguments: input }] })
let folder: AbsolutePath

beforeEach(async () => {
  const outer = await realpath(await mkdtemp(join(tmpdir(), 'minimap-ollama-turn-')))
  folder = absolutePath(join(outer, 'projekt'))
  await mkdir(join(folder, '.git'), { recursive: true })
  await writeFile(join(folder, 'plan.md'), 'Erste Zeile\n')
  await writeFile(join(outer, 'geheim.txt'), 'geheim')
})
afterEach(() => rm(join(folder, '..'), { recursive: true, force: true }))

/** Das Modell antwortet der Reihe nach; danach entscheidet es. */
function scripted(steps: OllamaStep[], more: Partial<Parameters<typeof fakeOllamaTurns>[0]> = {}) {
  const left = [...steps]
  return fakeOllamaTurns({ model: () => left.shift() ?? done, ...more })
}

type Fake = ReturnType<typeof fakeOllamaTurns>
async function run({ turns }: Fake, change: Partial<TurnInput> = {}, signal = new AbortController().signal) {
  const input: TurnInput = {
    cwd: folder,
    threadId: 'thread',
    agentId: 'agent',
    deliveryId: 'delivery',
    runId: 'run',
    session: { kind: 'new', id },
    prompt: 'Prüfe das.',
    capabilityProfile: 'workspace',
    model: 'qwen3:1.7b',
    deadline: Date.now() + 60_000,
    ...change
  }
  const events: TurnEvent[] = []
  for await (const event of turns.startTurn(input, signal)) events.push(event)
  return events
}
const toolsOf = (request: OllamaChatRequest | undefined) => (request?.tools ?? []).map((tool) => tool.name)
const fails = (reason: TurnFailureReason) => expect.objectContaining({ kind: 'failure', reason })

describe('Verlauf', () => {
  it('setzt eine Session mit allem fort, was gesagt wurde', async () => {
    const fake = scripted([])
    await run(fake)
    await run(fake, { session: { kind: 'resume', id }, prompt: 'Und jetzt?' })
    const contents = fake.requests[1]!.messages.map(({ content }) => content).join('\n')
    expect(contents).toContain('Prüfe das.')
    expect(contents).toContain('"body":"Fertig"')
    expect(contents).toContain('Und jetzt?')
  })

  it('lässt nur ein Modell ohne Aus von selbst denken; die erzwungene Entscheidung kommt immer ohne', async () => {
    const thinks = async (thinksAlways?: true) => {
      const fake = scripted([{ text: 'Es ist Petrol.' }], thinksAlways && { thinksAlways })
      await run(fake)
      return fake.requests.map(({ think, format }) => [think, format !== undefined])
    }
    expect(await thinks()).toEqual([
      [false, false],
      [false, true]
    ])
    expect(await thinks(true)).toEqual([
      [true, false],
      [false, true]
    ])
  })

  it('meldet eine Session ohne Verlauf als verloren, ohne das Modell zu fragen', async () => {
    const fake = scripted([])
    expect(await run(fake, { session: { kind: 'resume', id } })).toEqual([fails('session-not-found')])
    expect(fake.requests).toEqual([])
  })

  it('lässt in einer Session nur einen Turn zu', async () => {
    const fake = scripted(['hang'])
    const stop = new AbortController()
    const first = run(fake, {}, stop.signal)
    await expect.poll(fake.alive).toBe(1)
    expect(await run(fake)).toEqual([fails('session-busy')])
    stop.abort()
    expect((await first).at(-1)).toEqual(fails('canceled'))
  })

  it('behält einen Verlauf nicht, der das Fenster zur Hälfte füllt', async () => {
    const fake = scripted([{ ...(done as object), promptTokens: 5000 }])
    expect((await run(fake)).at(-1)).toMatchObject({ kind: 'result', sessionEnded: true })
    expect(fake.contexts.size).toBe(0)
  })

  it('hält eine Session der Version 2 nicht fest', async () => {
    const fake = scripted([])
    await run(fake, { managedMcp: { handle: 'a'.repeat(64) } })
    expect(fake.contexts.size).toBe(0)
  })
})

describe('Rechte', () => {
  it('schreibt im Profil workspace in den Ordner, ohne zu fragen', async () => {
    const fake = scripted([call('write_file', { path: 'neu.md', content: 'Neu' })])
    const events = await run(fake)
    expect(await readFile(join(folder, 'neu.md'), 'utf8')).toBe('Neu')
    expect(events).not.toContainEqual({ kind: 'permission-required' })
    expect(events.at(-1)).toMatchObject({ kind: 'result' })
  })

  it.each([
    ['außerhalb', '../geheim.txt'],
    ['in .git', '.git/config'],
    ['in .claude', '.claude/settings.json'],
    ['in .mcp.json', '.mcp.json']
  ])('schreibt nicht %s und fragt den Menschen', async (_, path) => {
    const fake = scripted([call('write_file', { path, content: 'überschrieben' })])
    const events = await run(fake)
    expect(events.at(-1)).toEqual(fails('permission-required'))
    if (path.startsWith('..')) expect(await readFile(join(folder, path), 'utf8')).toBe('geheim')
    else expect(existsSync(join(folder, path))).toBe(false)
  })

  it('bietet in read-only kein Schreiben an; nach einem Versuch geht der Turn weiter', async () => {
    const fake = scripted([call('write_file', { path: 'neu.md', content: 'Neu' })])
    const events = await run(fake, { capabilityProfile: 'read-only' })
    expect(toolsOf(fake.requests[0])).not.toContain('write_file')
    expect(events.at(-1)).toMatchObject({ kind: 'result' })
    expect(existsSync(join(folder, 'neu.md'))).toBe(false)
  })

  it.each(['read-only', 'workspace'] as const)('hat in %s keine Shell', async (capabilityProfile) => {
    const fake = scripted([])
    await run(fake, { capabilityProfile })
    expect(toolsOf(fake.requests[0])).toContain('read_file')
    expect(toolsOf(fake.requests[0]).filter((name) => /shell|command|exec|bash/.test(name))).toEqual([])
  })

  it('gibt den Beleg des Turns nur dem Programm der Inbox und nur deren vier Werkzeuge dem Modell', async () => {
    const fake = scripted([])
    await run(fake, { managedMcp: { handle: 'a'.repeat(64) } })
    expect(toolsOf(fake.requests[0])).not.toContain('claim_message')
    expect(fake.servers).toMatchObject([
      { name: 'minimap-inbox', transport: { type: 'stdio', env: { MINIMAP_INBOX_TURN: 'a'.repeat(64) } } }
    ])
    expect(JSON.stringify(fake.requests)).not.toContain('a'.repeat(64))
    expect(fake.alive()).toBe(0)
  })

  it('ruft ein Werkzeug der Inbox über deren Programm auf', async () => {
    const fake = scripted([call('get_inbox_info', {})])
    const events = await run(fake, { managedMcp: { handle: 'a'.repeat(64) } })
    expect(fake.inbox.calls).toMatchObject([{ server: 'minimap-inbox', name: 'get_inbox_info' }])
    expect(events.at(-1)).toMatchObject({ kind: 'result' })
  })

  it('beginnt ohne das Programm der Inbox keinen Turn in Version 2', async () => {
    const fake = scripted([], { program: undefined })
    expect((await run(fake, { managedMcp: { handle: 'a'.repeat(64) } })).at(-1)).toEqual(fails('invalid-input'))
    expect(fake.requests).toEqual([])
  })
})

describe('Gründe', () => {
  it.each<[string, Partial<TurnInput>, TurnFailureReason]>([
    ['kein Modell', { model: undefined }, 'model-missing'],
    ['full', { capabilityProfile: 'full' }, 'value-invalid'],
    ['Frist vorbei', { deadline: 1 }, 'timeout']
  ])('%s: kein Turn beginnt', async (_, change, reason) => {
    const fake = scripted([])
    expect(await run(fake, change)).toEqual([fails(reason)])
    expect(fake.requests).toEqual([])
  })

  it('nennt ein Modell ohne Werkzeuge beim Namen, statt es zu fragen', async () => {
    const fake = scripted([], { capabilities: ['completion', 'vision'] })
    expect(await run(fake)).toEqual([fails('model-without-tools')])
    expect(fake.requests).toEqual([])
  })

  it.each<[OllamaStep, TurnFailureReason]>([
    ['server-unreachable', 'offline'],
    ['server-gone', 'unclear'],
    ['model-missing', 'model-missing'],
    ['signed-out', 'signed-out'],
    ['rate-limited', 'rate-limited']
  ])('%s endet als %s', async (step, reason) => {
    expect((await run(scripted([step]))).at(-1)).toEqual(fails(reason))
  })

  it.each<[OllamaReason, TurnFailureReason]>([
    ['server-unreachable', 'offline'],
    ['server-gone', 'offline'],
    ['model-missing', 'model-missing'],
    ['signed-out', 'signed-out'],
    ['rate-limited', 'rate-limited'],
    ['canceled', 'canceled']
  ])('ist das Modell nicht zu lesen (%s), beginnt kein Turn: %s', async (unreadable, reason) => {
    const fake = scripted([], { unreadable })
    expect(await run(fake)).toEqual([fails(reason)])
    expect(fake.requests).toEqual([])
  })

  it('endet an der Frist als timeout, nicht als Abbruch', async () => {
    const fake = scripted(['hang'])
    expect((await run(fake, { deadline: Date.now() + 300 })).at(-1)).toEqual(fails('timeout'))
    expect(fake.alive()).toBe(0)
  })
})

describe('Fenster', () => {
  /** Ein Modell, dessen Tokens aus der Länge der Nachrichten kommen, wie bei Quelltext mit Zeilennummern. */
  const tokensOf = (request: OllamaChatRequest) =>
    Math.ceil(request.messages.reduce((sum, { content }) => sum + content.length, 0) / 3) + 600

  it('liest eine Datei mit 2000 Zeilen bei num_ctx 8192 in Stücken, ohne den Turn zu verlieren', async () => {
    const lines = Array.from({ length: 2000 }, (_, index) => `const wert${index + 1} = berechne(${index + 1})`)
    await writeFile(join(folder, 'lang.ts'), lines.join('\n'))
    const fake = fakeOllamaTurns({
      model(request) {
        const promptTokens = tokensOf(request)
        const last = request.messages.at(-1)!
        const next = /offset=(\d+)/.exec(last.content)?.[1]
        const reads = request.messages.filter(({ role }) => role === 'tool').length
        if (last.role === 'tool' && reads >= 4) return { ...(done as object), promptTokens }
        const offset = next === undefined ? {} : { offset: Number(next) }
        return { calls: [{ name: 'read_file', arguments: { path: 'lang.ts', ...offset } }], promptTokens }
      }
    })
    const events = await run(fake)
    expect(events.at(-1)).toMatchObject({ kind: 'result' })
    const results = fake.requests.at(-1)!.messages.filter(({ role }) => role === 'tool')
    expect(results[0]!.content).toMatch(/^1\tconst wert1 /)
    expect(results[0]!.content.length).toBeLessThan(8192)
    expect(Number(/offset=(\d+)/.exec(results[1]!.content)![1])).toBeGreaterThan(
      Number(/offset=(\d+)/.exec(results[0]!.content)![1])
    )
    for (const request of fake.requests) expect(tokensOf(request)).toBeLessThan(8192 * 0.85)
  })

  it('kürzt auch eine Suche und eine Antwort der Inbox', async () => {
    await writeFile(join(folder, 'viel.txt'), 'nadel im heuhaufen\n'.repeat(3000))
    const fake = scripted([call('grep', { pattern: 'nadel' })])
    expect((await run(fake)).at(-1)).toMatchObject({ kind: 'result' })
    expect(fake.requests[1]!.messages.at(-1)!.content.length).toBeLessThan(6000)
  })

  it('meldet nach einem vollen Fenster die Session als beendet', async () => {
    const fake = scripted([{ ...(call('read_file', { path: 'plan.md' }) as object), promptTokens: 8000 }])
    expect((await run(fake)).at(-1)).toEqual({ kind: 'failure', reason: 'too-large', sessionEnded: true })
  })
})

describe('Entscheidung', () => {
  it.each<[OllamaStep, TurnFailureReason]>([
    ['server-gone', 'unclear'],
    ['rate-limited', 'rate-limited'],
    ['signed-out', 'signed-out'],
    [{ text: 'wieder Prosa' }, 'invalid-result'],
    [{ text: 'wieder Prosa', promptTokens: 8000 }, 'too-large']
  ])('nennt den Grund, wenn die Nachfrage an %o scheitert', async (step, reason) => {
    const fake = scripted([{ text: 'Prosa.' }, step])
    expect((await run(fake)).at(-1)).toEqual(fails(reason))
    // Die Session lässt sich fortsetzen; nur ein volles Fenster beendet sie.
    expect(fake.contexts.size).toBe(reason === 'too-large' ? 0 : 1)
  })

  it('zählt die Tokens der Nachfrage mit', async () => {
    const events = await run(scripted([{ text: 'Prosa.', promptTokens: 50 }]))
    expect(events.filter(({ kind }) => kind === 'usage')).toEqual([
      { kind: 'usage', inputTokens: 50, outputTokens: 10 },
      { kind: 'usage', inputTokens: 100, outputTokens: 10 }
    ])
  })

  it('fragt nach Prosa einmal in fester Form nach, ohne Werkzeuge', async () => {
    const fake = scripted([{ text: 'Das ist erledigt.' }])
    expect((await run(fake)).at(-1)).toMatchObject({ kind: 'result', decision: { kind: 'reply', body: 'Fertig' } })
    expect(fake.requests).toHaveLength(2)
    expect(fake.requests[1]).toMatchObject({ format: { required: ['kind'] } })
    expect(fake.requests[1]!.tools).toBeUndefined()
  })

  it('gibt ein Bild nur einem Modell, das es sieht', async () => {
    const blind = scripted([], { capabilities: ['completion', 'tools'] })
    await run(blind)
    expect(toolsOf(blind.requests[0])).not.toContain('view_image')
    const sees = scripted([])
    await run(sees)
    expect(toolsOf(sees.requests[0])).toContain('view_image')
  })
})

it('hinterlässt bei einem einmaligen Turn keinen fortsetzbaren Verlauf', async () => {
  const fake = scripted([])
  const events = await run(fake, { ephemeral: true, capabilityProfile: 'read-only' })
  expect(events.at(-1)?.kind).toBe('result')
  expect(fake.contexts.size).toBe(0)
  expect(await run(fake, { session: { kind: 'resume', id } })).toEqual([fails('session-not-found')])
})
