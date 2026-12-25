/**
 * Die Prüfungen aus Spike 06 (`negative.mjs`) ohne Modell: echter MCP-Prozess
 * (`runStudioServer`, im Test im selben Prozess) an der echten Pipe des
 * Adapters, Gateway mit fester Uhr. Jede Abweisung hat ihren Grund.
 */
import { connect } from 'node:net'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { PassThrough } from 'node:stream'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { absolutePath, type AbsolutePath } from '@src/shared/brands'
import { pathPlatformFor } from '@src/shared/path-containment'
import { studioToolHost } from '@src/main/adapters/studio-tool/host'
import { runStudioServer } from '@src/main/adapters/studio-tool/server-run'
import { createToolGateway, type ToolGrant } from '@src/main/studio/tool-gateway'
import type { StudioPipeListener } from '@src/main/ports/studio-tool'
import { sid } from '../../../fakes/session-id'

const platform = pathPlatformFor(process.platform)
const session = sid('11111111-1111-4111-8111-111111111111')
const task = 'ho-01m9j8wh4r6m9wcn36'
const feedback = 'an-01m9j631vryj1tbam6'
const report = { task, feedback, change: 'Knopf größer', files: ['index.html'], check: 'angesehen' }

let folder: string
let envA: AbsolutePath
let envB: AbsolutePath
let listener: StudioPipeListener
let now = 1_000
let pid: number | undefined
let reported: { grant: ToolGrant; input: unknown }[]
let refusals: string[]
let checks: string[]
let ended: string[]
let gateway: ReturnType<typeof createToolGateway>
const servers: PassThrough[] = []

beforeEach(async () => {
  folder = mkdtempSync(join(tmpdir(), 'minimap-studio-tool-'))
  envA = absolutePath(join(folder, 'project'))
  envB = absolutePath(join(folder, 'project-b'))
  now = 1_000
  pid = undefined
  reported = []
  refusals = []
  // Je Gateway eine eigene Liste: Verbindungen des vorigen Tests schließen noch nach.
  const endedHere: string[] = (ended = [])
  checks = []
  let counter = 0
  gateway = createToolGateway({
    now: () => now,
    token: () => `token-${++counter}`,
    platform,
    pidOf: async () => pid,
    report: async (grant, input) => {
      reported.push({ grant, input })
      return { ok: true, result: { accepted: true } }
    },
    refused: (reason) => refusals.push(reason),
    check: async (_grant, tool) => {
      checks.push(tool)
      return { ok: true, result: { tool } }
    },
    approvalEnded: (_grant, end) => endedHere.push(end)
  })
  const host = studioToolHost({
    folder: absolutePath(join(folder, 'configs')),
    packaged: false,
    system: process.platform,
    execPath: process.execPath,
    entry: 'index.js'
  })
  const listening = await host.listen(() => gateway.connect())
  if ('reason' in listening) throw new Error('Pipe geht nicht auf')
  listener = listening
})

afterEach(() => {
  for (const stdin of servers.splice(0)) stdin.end()
  listener.dispose()
  rmSync(folder, { recursive: true, force: true })
})

/** Startet den MCP-Prozess mit diesem Token in diesem Ordner; `call` ruft ein Werkzeug über JSON-RPC. */
function adapter(token: string | undefined, cwd: string = envA, address: string = listener.address, ppid = 4242) {
  const stdin = new PassThrough()
  servers.push(stdin)
  const replies = new Map<number, (value: unknown) => void>()
  let buffer = ''
  const env: Record<string, string | undefined> = { MINIMAP_STUDIO_PIPE: address, MINIMAP_STUDIO_TOKEN: token }
  void runStudioServer({
    env,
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
    ppid,
    cwd
  })
  let id = 0
  const ask = (method: string, params?: unknown): Promise<unknown> => {
    id += 1
    const promise = new Promise((done) => replies.set(id, done))
    stdin.write(`${JSON.stringify({ jsonrpc: '2.0', id, method, params })}\n`)
    return promise
  }
  return {
    env,
    ask,
    async call(name: string, args: object = report): Promise<string> {
      const { result } = (await ask('tools/call', { name, arguments: args })) as {
        result: { isError?: boolean; content: { text: string }[] }
      }
      return result.isError ? result.content[0]!.text : 'ok'
    }
  }
}

/** Ein Start in `envA` mit Session; `bind` wie nach `claude agents`. */
function issued(bind = true) {
  const started = gateway.issue({ key: 'k1', environment: envA, root: envA })
  if (bind) gateway.bind(started.grant.id, session)
  return started
}

describe('Gateway des Studio-Werkzeugs (Spike 06, negative.mjs)', () => {
  it('ein gültiger Start: tools/list, report_result; das Token verschwindet aus der Umgebung', async () => {
    const { token } = issued()
    const a = adapter(token)
    const listed = (await a.ask('tools/list')) as { result: { tools: { name: string }[] } }
    expect(listed.result.tools.map(({ name }) => name)).toEqual([
      'report_result',
      'check_snapshot',
      'check_expect',
      'check_capture',
      'check_open',
      'check_click',
      'check_fill',
      'check_select',
      'check_scroll',
      'dev_resize',
      'dev_refresh',
      'open_dev_browser',
      'dev_status',
      'dev_close',
      'dev_feedback',
      'ecs_list',
      'ecs_inspect',
      'ecs_draft',
      'ecs_simulate',
      'ecs_explain',
      'ecs_replay'
    ])
    expect(await a.call('report_result')).toBe('ok')
    expect(a.env['MINIMAP_STUDIO_TOKEN']).toBeUndefined()
    expect(reported).toHaveLength(1)
    expect(reported[0]!.grant).toMatchObject({ session, environment: envA, ppid: 4242 })
  })

  it('Session-ID in der Eingabe: fremd abgewiesen, passend nur abgeglichen', async () => {
    const a = adapter(issued().token)
    expect(await a.call('report_result', { ...report, sessionId: '22222222-2222-4222-8222-222222222222' })).toBe(
      'refused: foreign-session'
    )
    expect(await a.call('report_result', { ...report, sessionId: session })).toBe('ok')
  })

  it('Datei außerhalb der Umgebung', async () => {
    const a = adapter(issued().token)
    expect(await a.call('report_result', { ...report, files: ['../project-b/x.html'] })).toBe(
      'refused: outside-environment'
    )
    expect(reported).toHaveLength(0)
  })

  it('zweites Einlösen desselben Tokens', async () => {
    const { token } = issued()
    expect(await adapter(token).call('report_result')).toBe('ok')
    expect(await adapter(token).call('report_result')).toBe('refused: replay')
  })

  it('Aufruf nach Widerruf und nach neuem Start (superseded)', async () => {
    const first = issued()
    const a = adapter(first.token)
    expect(await a.call('report_result')).toBe('ok')
    gateway.revoke(first.grant.id, 'revoked')
    expect(await a.call('report_result')).toBe('refused: revoked')
    const second = issued()
    const b = adapter(second.token)
    expect(await b.call('report_result')).toBe('ok')
    gateway.revoke(second.grant.id, 'superseded')
    expect(await b.call('report_result')).toBe('refused: superseded')
  })

  it('Token nach Einlösefrist', async () => {
    const { token } = issued()
    now += 15 * 60_000 + 1
    expect(await adapter(token).call('report_result')).toBe('refused: expired')
  })

  it('Adapter in anderer Umgebung gestartet', async () => {
    expect(await adapter(issued().token, envB).call('report_result')).toBe('refused: wrong-environment')
  })

  it('ohne Token, erfundenes Token', async () => {
    expect(await adapter(undefined).call('report_result')).toBe('refused: no-token')
    expect(await adapter('erfunden').call('report_result')).toBe('refused: unknown-token')
  })

  it('unbekanntes Werkzeug und ungültige Eingabe', async () => {
    const a = adapter(issued().token)
    expect(await a.call('write_file', {})).toBe('refused: unknown-tool')
    expect(await a.call('report_result', { task, feedback })).toBe('refused: invalid')
    expect(refusals).toEqual(['unknown-tool', 'invalid'])
  })

  it('Session noch nicht bekannt: kein Ergebnis', async () => {
    expect(await adapter(issued(false).token).call('report_result')).toBe('refused: foreign-session')
  })

  it('gemeldete ppid passt nicht zur PID der Session (Plausibilität)', async () => {
    pid = 1234
    expect(await adapter(issued().token, envA, listener.address, 4242).call('report_result')).toBe(
      'refused: foreign-session'
    )
    expect(await adapter(issued().token, envA, listener.address, 1234).call('report_result')).toBe('ok')
  })

  it('Pipe nicht erreichbar, Gateway weg', async () => {
    const away = adapter(issued().token, envA, join(folder, 'nirgends'))
    expect(await away.call('report_result')).toBe('refused: gateway-unreachable')
    const a = adapter(issued().token)
    expect(await a.call('report_result')).toBe('ok')
    listener.dispose()
    await new Promise((done) => setTimeout(done, 50))
    expect(await a.call('report_result')).toBe('refused: gateway-gone')
  })

  it('Pipe direkt: Aufruf ohne Einlösen, nur mit Session-ID; zweites Einlösen auf derselben Verbindung', async () => {
    const { token } = issued()
    const replies: unknown[] = []
    await new Promise<void>((done) => {
      const socket = connect(listener.address, () => {
        socket.write(
          `${JSON.stringify({ id: 1, op: 'call', tool: 'report_result', input: { ...report, sessionId: session } })}\n`
        )
        socket.write(`${JSON.stringify({ id: 2, op: 'redeem', token, pid: 1, ppid: 2, cwd: envA })}\n`)
        socket.write(`${JSON.stringify({ id: 3, op: 'redeem', token, pid: 1, ppid: 2, cwd: envA })}\n`)
        socket.write('kein json\n')
      })
      socket.setEncoding('utf8')
      let buffer = ''
      socket.on('data', (chunk: string) => {
        buffer += chunk
        const lines = buffer.split('\n').filter(Boolean)
        if (lines.length === 4) {
          replies.push(...lines.map((line) => JSON.parse(line)))
          socket.end()
          done()
        }
      })
    })
    expect(replies).toEqual([
      { id: 1, reason: 'not-bound' },
      { id: 2, ok: true, result: { bound: true } },
      { id: 3, reason: 'already-bound' },
      { id: null, reason: 'invalid' }
    ])
  })
})

describe('Prüftab-Freigabe am Gateway (design-studio/20, Spike 06 §3.5)', () => {
  const click = { ref: '1:42' }

  /** Ein eingelöster Start mit offener Verbindung. */
  async function bound() {
    const started = issued()
    const a = adapter(started.token)
    expect(await a.call('report_result')).toBe('ok')
    return { a, id: started.grant.id }
  }

  it('ohne Freigabe no-approval; report_result geht', async () => {
    const { a } = await bound()
    expect(await a.call('check_snapshot', {})).toBe('refused: no-approval')
    expect(await a.call('report_result')).toBe('ok')
    expect(checks).toEqual([])
  })

  it('Freigabe nur auf einer gebundenen Identität', async () => {
    const started = issued()
    expect(gateway.approve(started.grant.id, 'observe')).toEqual({ reason: 'not-bound' })
    expect(gateway.approve('g999', 'observe')).toEqual({ reason: 'not-bound' })
  })

  it('„Nur beobachten“: lesen ja, klicken outside-scope; neuer Umfang ohne Neustart', async () => {
    const { a, id } = await bound()
    expect(gateway.approve(id, 'observe')).toMatchObject({ scope: 'observe', state: 'active' })
    expect(await a.call('check_snapshot', {})).toBe('ok')
    expect(await a.call('check_click', click)).toBe('refused: outside-scope')
    gateway.approve(id, 'test')
    expect(await a.call('check_click', click)).toBe('ok')
    expect(checks).toEqual(['check_snapshot', 'check_click'])
  })

  it('nach Ablauf (höchstens 15 Minuten) approval-expired; report_result geht weiter', async () => {
    const { a, id } = await bound()
    expect(gateway.approve(id, 'test', 60 * 60_000)).toMatchObject({ expiresAt: now + 15 * 60_000 })
    now += 15 * 60_000 + 1
    expect(await a.call('check_snapshot', {})).toBe('refused: approval-expired')
    expect(gateway.allows(id, 'check_snapshot')).toBe(false)
    expect(await a.call('report_result')).toBe('ok')
    expect(ended).toEqual(['expired'])
  })

  it('nach Widerruf approval-revoked; report_result geht weiter; neue Freigabe wieder ok', async () => {
    const { a, id } = await bound()
    gateway.approve(id, 'observe')
    gateway.endApproval(id, 'revoked')
    expect(await a.call('check_expect', { kind: 'route', route: '/' })).toBe('refused: approval-revoked')
    expect(await a.call('report_result')).toBe('ok')
    gateway.approve(id, 'observe')
    expect(await a.call('check_expect', { kind: 'route', route: '/' })).toBe('ok')
  })

  it('Ende der Identität (superseded, revoked) beendet die Freigabe, danach keine Eingaben', async () => {
    const first = await bound()
    gateway.approve(first.id, 'test')
    gateway.revoke(first.id, 'superseded')
    expect(await first.a.call('check_click', click)).toBe('refused: superseded')
    expect(gateway.approval(first.id)).toMatchObject({ state: 'ended', end: 'identity' })
    const second = await bound()
    gateway.approve(second.id, 'test')
    gateway.revoke(second.id, 'revoked')
    expect(await second.a.call('check_click', click)).toBe('refused: revoked')
    expect(await second.a.call('report_result')).toBe('refused: revoked')
    expect(checks).toEqual([])
    expect(ended).toEqual(['identity', 'identity'])
  })

  it('Verbindung bricht ab (Crash): Identität revoked, die Freigabe endet', async () => {
    const { id } = await bound()
    gateway.approve(id, 'observe')
    for (const stdin of servers.splice(0)) stdin.end()
    await vi.waitFor(() => expect(gateway.approval(id)).toMatchObject({ state: 'ended', end: 'identity' }))
    expect(gateway.approve(id, 'observe')).toEqual({ reason: 'not-bound' })
  })

  it('ungültige Eingabe und fremde Session an einem Prüftab-Werkzeug', async () => {
    const { a, id } = await bound()
    gateway.approve(id, 'test')
    expect(await a.call('check_click', { ref: 'x' })).toBe('refused: invalid')
    expect(await a.call('check_open', { route: '//evil.test/' })).toBe('refused: invalid')
    expect(await a.call('check_snapshot', { sessionId: '22222222-2222-4222-8222-222222222222' })).toBe(
      'refused: foreign-session'
    )
  })
})
