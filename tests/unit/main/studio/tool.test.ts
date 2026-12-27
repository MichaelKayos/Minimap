import { documentWords } from '@tests/support/studio-document'
import { jsonStudio } from '@src/main/adapters/app-data/studio-profile'
import { createHandoffJournal } from '@src/main/adapters/app-data/handoff-journal'
/**
 * Das Studio-Werkzeug je Session (design-studio/24, S4, S8, S10): Datei für
 * `--mcp-config` je Session, neues Token vor jedem Wecken, `report_result`
 * schreibt `## Ergebnis` über `update`, Abweisungen im Verlauf.
 */
import { mkdir, mkdtemp, readFile, realpath, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { environmentFiles as files } from '@src/main/adapters/node-files/text-files'
import { createStudioTool } from '@src/main/studio'
import { APP_FILES, type AppData, type AppFile } from '@src/main/ports/app-data'
import { absolutePath, type AbsolutePath } from '@src/shared/brands'
import { pathPlatformFor } from '@src/shared/path-containment'
import { handoffText, type HandoffRecord } from '@src/shared/studio/handoff'
import { readHandoffBody } from '@src/shared/studio/handoff-result'
import { splitHead } from '@src/shared/frontmatter'
import { sid } from '@tests/fakes/session-id'
import { fakeLocalToolHost, type FakeLocalToolHost } from '@tests/fakes/local-tool-host'
import { contentIn } from '@tests/fakes/app-data'

const de = documentWords('de')
const en = documentWords('en')
const session = sid('11111111-1111-4111-8111-111111111111')
const stranger = sid('22222222-2222-4222-8222-222222222222')
const task = 'ho-01m9j8wh4r6m9wcn36'
const note = 'an-01m9j631vryj1tbam6'

function memoryAppData(): AppData {
  const stored = new Map<AppFile, unknown>()
  return {
    removeHistoryVersion: vi.fn(),
    read: (file) => ({ ok: true, value: stored.get(file) as Record<string, unknown> | undefined }),
    setKey: (file, key, value) => {
      stored.set(file, { ...(stored.get(file) as object), [key]: value })
      return { ok: true }
    },
    update: (file, change) => {
      const next = change(stored.get(file))
      if (next === undefined) return { ok: false, reason: 'unchanged' }
      stored.set(file, JSON.parse(JSON.stringify(next)))
      return { ok: true }
    }
  }
}

let directory: string
let env: AbsolutePath
let appData: AppData
let host: FakeLocalToolHost
let counter: number

function toolWith(server = fakeLocalToolHost(), pid?: number) {
  host = server
  return createStudioTool({
    host,
    studioProfile: jsonStudio(appData),
    files,
    platform: pathPlatformFor(process.platform),
    pidOf: async () => pid,
    words: () => ({ write: de, known: [de, en] }),
    log: { error: vi.fn() },
    now: () => 1_000,
    token: () => `token-${++counter}`
  })
}

const keyOf = (config: string): string =>
  config
    .split(/[\\/]/)
    .pop()!
    .replace(/\.json$/, '')

async function redeem(token: string | undefined, cwd: string = env) {
  const peer = host.connect()
  const answer = await peer.send({ id: 1, op: 'redeem', token: token ?? '', pid: 7, ppid: 8, cwd })
  return { answer, call: (input: object) => peer.send({ id: 2, op: 'call', tool: 'report_result', input }) }
}

/** Ein gesendeter Auftrag an `to` mit seiner Datei im Ordner des Fensters. */
async function sentHandoff(to = session, worktree?: AbsolutePath): Promise<void> {
  const record: HandoffRecord = {
    id: task,
    prototype: 'pr-01m9fh5nt0garhjtdh',
    session: to,
    notes: [note],
    state: 'sent',
    path: `.minimap/studio/handoffs/${task}.md`,
    where: worktree ? 'session' : 'window',
    updatedAt: '2026-12-12T10:00:00.000Z'
  }
  createHandoffJournal(appData).put(env, record)
  const folder = worktree ?? env
  await mkdir(join(folder, '.minimap', 'studio', 'handoffs'), { recursive: true })
  const text = handoffText(
    {
      id: task,
      prototype: { id: record.prototype, name: 'Kundenliste' },
      createdAt: record.updatedAt,
      instruction: 'Überarbeite.',
      items: [
        { no: '01', note: { id: note, revision: 1, route: '/', viewport: { width: 800, height: 600 }, comment: 'A.' } }
      ]
    },
    { ...de, resultHint: de.toolHint }
  )
  await writeFile(join(folder, '.minimap', 'studio', 'handoffs', `${task}.md`), text)
}

beforeEach(async () => {
  directory = await realpath(await mkdtemp(join(tmpdir(), 'minimap-tool-')))
  env = absolutePath(directory)
  appData = memoryAppData()
  counter = 0
})

afterEach(async () => {
  await rm(directory, { recursive: true, force: true })
})

describe('Start und Wecken (S4)', () => {
  it('erster Start: Datei mit Token je Session, danach gebunden und gemerkt', async () => {
    const tool = toolWith()
    const started = await tool.start(env, env)
    const key = keyOf(started!.config)
    expect(host.tokenOf(key)).toBe('token-1')
    started!.bind(session)
    expect(tool.resultWay(session)).toEqual({ kind: 'tool' })
    expect(tool.resultWay(stranger)).toEqual({ kind: 'file', reason: 'not-studio-started' })
    expect(contentIn(appData, APP_FILES.studioTool)).toEqual({ [session]: { key, environment: env, root: env } })
  })

  it('nach dem Einlösen kein Token mehr in der Datei; vor dem Wecken ein neues, der alte Grant ist superseded', async () => {
    const tool = toolWith()
    const started = await tool.start(env, env)
    const key = keyOf(started!.config)
    started!.bind(session)
    const first = await redeem('token-1')
    expect(first.answer).toEqual({ id: 1, ok: true, result: { bound: true } })
    await vi.waitFor(() => expect(host.tokenOf(key)).toBe(''))
    await tool.wake(session)
    expect(host.tokenOf(key)).toBe('token-2')
    expect(await first.call({ task, feedback: note, change: 'x' })).toEqual({ id: 2, reason: 'superseded' })
    expect((await redeem('token-2')).answer).toMatchObject({ ok: true })
  })

  it('Schreiben je Datei nacheinander: Das Leeren nach dem Einlösen überholt nie das neue Token', async () => {
    const server = fakeLocalToolHost()
    const write = server.writeConfig.bind(server)
    let open = 0
    let most = 0
    server.writeConfig = async (key, text) => {
      open += 1
      most = Math.max(most, open)
      const empty = (JSON.parse(text) as { mcpServers: { studio: { env: Record<string, string> } } }).mcpServers.studio
        .env['MINIMAP_STUDIO_TOKEN']
      await new Promise((done) => setTimeout(done, empty === '' ? 30 : 0))
      open -= 1
      return write(key, text)
    }
    const tool = toolWith(server)
    const started = await tool.start(env, env)
    const key = keyOf(started!.config)
    started!.bind(session)
    await redeem('token-1')
    await tool.wake(session)
    await new Promise((done) => setTimeout(done, 60))
    expect(host.tokenOf(key)).toBe('token-2')
    expect(most).toBe(1)
  })

  it('auch nach einem Neustart der App: dieselbe Datei, neues Token', async () => {
    const started = await toolWith().start(env, env)
    started!.bind(session)
    const again = toolWith()
    await again.wake(session)
    expect(host.tokenOf(keyOf(started!.config))).toBe('token-2')
  })

  it('Werkzeug nur mit tragendem Grant: nach einem Neustart ohne Wecken, nach dem Ende der Verbindung oder abgelaufen der Dateiweg', async () => {
    let now = 1_000
    const tool = toolWith()
    const started = await tool.start(env, env)
    started!.bind(session)
    expect(tool.resultWay(session)).toEqual({ kind: 'tool' })
    expect(toolWith(host).resultWay(session)).toEqual({ kind: 'file', reason: 'unavailable' })
    const fresh = createStudioTool({
      host,
      studioProfile: jsonStudio(appData),
      files,
      platform: pathPlatformFor(process.platform),
      pidOf: async () => undefined,
      words: () => ({ write: de, known: [de, en] }),
      log: { error: vi.fn() },
      now: () => now,
      token: () => `token-${++counter}`
    })
    await fresh.wake(session)
    const peer = host.connect()
    await peer.send({ id: 1, op: 'redeem', token: `token-${counter}`, pid: 7, ppid: 8, cwd: env })
    now += 60 * 60_000
    expect(fresh.resultWay(session)).toEqual({ kind: 'tool' })
    peer.close()
    expect(fresh.resultWay(session)).toEqual({ kind: 'file', reason: 'unavailable' })
    await fresh.wake(session)
    now += 60 * 60_000
    expect(fresh.resultWay(session)).toEqual({ kind: 'file', reason: 'unavailable' })
  })

  it('nach dem Ende (Abschalten des Studios, erweiterungen/36): kein neuer Grant, der alte trägt nicht mehr', async () => {
    const tool = toolWith()
    const started = await tool.start(env, env)
    const key = keyOf(started!.config)
    started!.bind(session)
    const first = await redeem('token-1')
    await vi.waitFor(() => expect(host.tokenOf(key)).toBe(''))
    tool.dispose()
    await tool.wake(session)
    expect(host.tokenOf(key)).toBe('')
    expect(await tool.start(env, env)).toBeUndefined()
    expect(tool.resultWay(session)).toEqual({ kind: 'file', reason: 'unavailable' })
    expect(await tool.inProcess.report(session, {})).toEqual({ reason: 'not-bound' })
    expect(await first.call({ task, feedback: note, change: 'x' })).toMatchObject({ id: 2, reason: expect.any(String) })
    // Die Datei der Session bleibt: Wieder eingeschaltet weckt ein neues Werkzeug sie mit neuem Token.
    expect(contentIn(appData, APP_FILES.studioTool)).toEqual({ [session]: { key, environment: env, root: env } })
  })

  it('ein gescheiterter Start widerruft und lässt die Datei ohne Server stehen (eine unklar gestartete Session läuft)', async () => {
    const tool = toolWith()
    const started = await tool.start(env, env)
    started!.cancel()
    const key = keyOf(started!.config)
    await vi.waitFor(() => expect(JSON.parse(host.configs.get(key) ?? 'null')).toEqual({ mcpServers: {} }))
    expect(host.removed).toEqual([])
    expect((await redeem('token-1')).answer).toEqual({ id: 1, reason: 'revoked' })
  })

  it('ohne Befehl für den MCP-Prozess: kein Werkzeug, Dateiweg mit Grund', async () => {
    const tool = toolWith(fakeLocalToolHost(null as never))
    expect(await tool.start(env, env)).toBeUndefined()
    expect(tool.available()).toBe(false)
  })
})

describe('report_result schreibt über den Hauptprozess (S8)', () => {
  it('schreibt die Agentennotiz unter „Ergebnis“; der Agent schreibt die Datei nicht', async () => {
    const tool = toolWith()
    ;(await tool.start(env, env))!.bind(session)
    await sentHandoff()
    const { call } = await redeem('token-1')
    expect(
      await call({ task, feedback: note, change: 'Knopf größer', files: ['index.html'], check: 'angesehen' })
    ).toEqual({
      id: 2,
      ok: true,
      result: { accepted: true, task, feedback: note, check: 'unchecked' }
    })
    const text = await readFile(join(env, '.minimap', 'studio', 'handoffs', `${task}.md`), 'utf8')
    expect(text).not.toContain(de.toolHint)
    expect(readHandoffBody(splitHead(text)!.body, [de, en], [note]).result?.notes).toEqual([
      { note, agent: { change: 'Knopf größer', files: 'index.html', check: 'angesehen' } }
    ])
  })

  it('Auftrag an eine andere Session: foreign-session, im Verlauf als Grund', async () => {
    const tool = toolWith()
    const changed = vi.fn()
    tool.onChanged(changed)
    ;(await tool.start(env, env))!.bind(session)
    await sentHandoff(stranger)
    const { call } = await redeem('token-1')
    expect(await call({ task, feedback: note, change: 'x' })).toEqual({ id: 2, reason: 'foreign-session' })
    expect(changed).not.toHaveBeenCalled()
  })

  it('unbekannte Rückmeldung: invalid, und die Abweisung steht am Auftrag', async () => {
    const tool = toolWith()
    const changed = vi.fn()
    tool.onChanged(changed)
    ;(await tool.start(env, env))!.bind(session)
    await sentHandoff()
    const { call } = await redeem('token-1')
    expect(await call({ task, feedback: 'an-01m9j6fccr5vx1ywcy', change: 'x' })).toEqual({ id: 2, reason: 'invalid' })
    expect(createHandoffJournal(appData).of(env)[0]?.refusals).toEqual([
      { reason: 'invalid', at: new Date(1_000).toISOString() }
    ])
    expect(changed).toHaveBeenCalledWith(env)
  })

  it('Prüftab (design-studio/20): Freigabe am jüngsten Grant der Session, Beleg am Auftrag', async () => {
    const tool = toolWith()
    const changed = vi.fn()
    tool.onChanged(changed)
    ;(await tool.start(env, env))!.bind(session)
    await sentHandoff()
    await redeem('token-1')
    const grant = tool.grantOf(session, env)!
    expect(tool.grantOf(stranger, env)).toBeUndefined()
    // Nur im Fenster der Umgebung, in der die Session gestartet wurde.
    expect(tool.grantOf(session, absolutePath(join(directory, 'anderes')))).toBeUndefined()
    expect(tool.approvals.approve(grant, 'observe')).toMatchObject({ scope: 'observe', state: 'active' })
    const evidence = {
      finding: { kind: 'route' as const, route: '/' },
      passed: true,
      origin: 'index.html',
      at: new Date(1_000).toISOString(),
      viewport: { width: 800, height: 600 }
    }
    tool.recordCheck(
      { id: grant, key: 'k', environment: env, root: env, session, expiresAt: 0, state: 'bound' },
      task,
      evidence
    )
    expect(createHandoffJournal(appData).of(env)[0]?.checks).toEqual([evidence])
    expect(changed).toHaveBeenCalledWith(env)
  })

  it('ein Beleg trägt die Fassung nur, wenn der Auftrag demselben Prototyp gilt wie der Prüftab (A9)', async () => {
    const tool = toolWith()
    ;(await tool.start(env, env))!.bind(session)
    await sentHandoff()
    await redeem('token-1')
    const grant = tool.grantOf(session, env)!
    const bound = { id: grant, key: 'k', environment: env, root: env, session, expiresAt: 0, state: 'bound' as const }
    const evidence = {
      finding: { kind: 'route' as const, route: '/' },
      passed: true,
      origin: 'index.html',
      at: new Date(1_000).toISOString(),
      viewport: { width: 800, height: 600 }
    }
    tool.recordCheck(bound, task, evidence, { prototype: 'pr-01m9fht620fjwa6c2v', version: 2 })
    tool.recordCheck(bound, task, evidence, { prototype: 'pr-01m9fh5nt0garhjtdh', version: 3 })
    expect(createHandoffJournal(appData).of(env)[0]?.checks).toEqual([evidence, { ...evidence, version: 3 }])
  })

  it('Auftrag im Worktree der Session: dieselbe Datei, die die Warteschlange schrieb', async () => {
    const worktree = absolutePath(join(directory, 'projekt.worktrees', 'feature'))
    await mkdir(join(worktree, 'app'), { recursive: true })
    const tool = toolWith()
    ;(await tool.start(env, worktree))!.bind(session)
    await sentHandoff(session, worktree)
    const { answer, call } = await redeem('token-1', join(worktree, 'app'))
    expect(answer).toMatchObject({ ok: true })
    expect(await call({ task, feedback: note, change: 'im Worktree', files: ['app/index.html'] })).toMatchObject({
      ok: true
    })
    const text = await readFile(join(worktree, '.minimap', 'studio', 'handoffs', `${task}.md`), 'utf8')
    expect(text).toContain('im Worktree')
  })
})

describe('report_result im Prozess (ollama-integration/10, G12, G28)', () => {
  it('nur mit tragendem Grant der Session, mit denselben Prüfungen wie am Gateway', async () => {
    const tool = toolWith()
    expect(tool.inProcess.granted(session)).toBe(false)
    expect(await tool.inProcess.report(session, { task, feedback: note, change: 'x' })).toEqual({ reason: 'not-bound' })
    ;(await tool.start(env, env))!.bind(session)
    await sentHandoff()
    expect(tool.inProcess.granted(session)).toBe(true)
    expect(tool.inProcess.granted(stranger)).toBe(false)
    expect(await tool.inProcess.report(session, { task, feedback: note, change: 'x', sessionId: stranger })).toEqual({
      reason: 'foreign-session'
    })
    expect(await tool.inProcess.report(session, { task, feedback: note, change: 'Knopf größer' })).toEqual({
      ok: true,
      result: { accepted: true, task, feedback: note, check: 'unchecked' }
    })
    expect(createHandoffJournal(appData).of(env)[0]?.refusals).toEqual([
      { reason: 'foreign-session', at: new Date(1_000).toISOString() }
    ])
  })
})
