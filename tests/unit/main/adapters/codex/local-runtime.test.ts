import { createServer } from 'node:http'
import { once } from 'node:events'
import { mkdtemp, mkdir, writeFile, readFile, rm, realpath } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { expect, it, vi } from 'vitest'
import { parse } from 'valibot'
import { localServer } from '@src/main/adapters/codex/process'
import { agentPrograms } from '@src/main/adapters/agent-programs'
import { checkoutOwners } from '@src/main/adapters/checkout-owners'
import { nodeGitFiles } from '@src/main/adapters/node-files/git-files'
import { createCodex } from '@src/main/adapters/codex/provider'
import { nativeOpen, nativeStart, providerAnswer, nativeSteer } from '@src/shared/sessions/native-provider'
import type { NativeEvent } from '@src/shared/sessions/native-session'
import { open, config } from './test-server'

// Nur der Modell-Endpunkt wird ersetzt. Prozess, RPC und Sandbox sind echt.
// Kein Zugang des Rechners wird übernommen. Der Test sendet nur feste Beispieldaten.
const local = vi.hoisted(() => ({ url: '' }))
/** Die Programmsuche der App mit dem PATH dieses Prozesses (cli-aufrufe/07). */
const windowsPath = {
  id: 'win32' as const,
  shellVariables: async <Name extends string>() =>
    ({ PATH: process.env['PATH'] ?? '' }) as Partial<Record<Name, string>>,
  locateClaude: async () => undefined
}

vi.mock('node:child_process', async (importOriginal) => {
  const original = await importOriginal<typeof import('node:child_process')>()
  return {
    ...original,
    spawn(file: string, args: string[], options: import('node:child_process').SpawnOptions) {
      if (!local.url.startsWith('http://127.0.0.1:')) throw Error('Lokaler Endpunkt fehlt')
      const replaced = args.map((part) => part.replace('https://api.openai.com/v1', local.url))
      expect(replaced.some((value) => value.includes(local.url))).toBe(true)
      return original.spawn(file, replaced, options)
    }
  }
})
function responses() {
  const requests: string[] = []
  let hold = false
  let release: (() => void) | undefined
  let next: object | undefined
  let count = 0
  const http = createServer((req, res) => {
    let body = ''
    req.setEncoding('utf8')
    req.on('data', (part: string) => {
      body += part
    })
    req.on('end', () => requests.push(body))
    if (req.url !== '/v1/responses') {
      res.writeHead(404).end()
      return
    }
    const id = 'resp_' + ++count
    const item = next ?? {
      type: 'message',
      role: 'assistant',
      id: 'msg_' + count,
      content: [{ type: 'output_text', text: 'FERTIG', annotations: [] }]
    }
    next = undefined
    const chunks = [
      { type: 'response.created', response: { id, status: 'in_progress', output: [] } },
      { type: 'response.output_item.added', output_index: 0, item },
      { type: 'response.output_item.done', output_index: 0, item },
      { type: 'response.completed', response: { id, status: 'completed', output: [item] } }
    ]
    res.writeHead(200, { 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-cache' })
    const finish = () =>
      res.end(chunks.map((chunk) => 'event: ' + chunk.type + '\ndata: ' + JSON.stringify(chunk) + '\n\n').join(''))
    if (!hold) finish()
    else {
      hold = false
      release = finish
    }
  })
  return {
    http,
    requests,
    sessions() {
      next = { type: 'function_call', name: 'minimap_sessions', call_id: 'sessions_' + count, arguments: '{}' }
    },
    pause: () => {
      hold = true
    },
    waiting: () => !!release,
    release: () => {
      release?.()
      release = undefined
    },
    command(cmd = 'node check.cjs') {
      next = {
        type: 'function_call',
        name: 'exec_command',
        call_id: 'call_' + count,
        arguments: JSON.stringify({ cmd })
      }
    },
    patch(path: string) {
      next = {
        type: 'custom_tool_call',
        name: 'apply_patch',
        call_id: 'patch_' + count,
        input: '*** Begin Patch\n*** Update File: ' + path + '\n@@\n-ALT\n+NEU\n*** End Patch'
      }
    }
  }
}

async function fixture(root: string, tools?: 'workspace') {
  const cwd = join(root, 'projekt')
  await mkdir(cwd)
  await writeFile(join(cwd, 'check.cjs'), "console.log('KONTROLLE'); process.exitCode = 0\n")
  const model = responses()
  model.http.listen(0, '127.0.0.1')
  await once(model.http, 'listening')
  const addr = model.http.address()
  if (!addr || typeof addr === 'string') throw Error('Port fehlt')
  local.url = 'http://127.0.0.1:' + addr.port + '/v1'
  const server = localServer(
    process.platform,
    join(root, 'profil'),
    async () => (await agentPrograms(windowsPath).find('codex'))?.file,
    tools,
    checkoutOwners(join(root, 'owners'), nodeGitFiles)
  )
  const current = async () => ({ token: 'synthetic-minimap-only', account: open.accountId })
  const provider = createCodex({
    server,
    models: async () => ({ value: [config.model] }),
    version: '0.1.0',
    access: {
      current,
      signIn: current,
      cancel: vi.fn(),
      signingIn: () => false,
      signOut: async () => ({ reason: 'signed-out' })
    }
  })
  const events: NativeEvent[] = []
  const start = () => provider.open(parse(nativeOpen, { ...open, cwd }), (event) => events.push(event))
  async function turn(profile: string, decision?: 'deny' | 'approve' | 'steer', shell = profile === 'approval') {
    events.length = 0
    const runId = crypto.randomUUID()
    const result = await provider.start(
      parse(nativeStart, {
        sessionId: open.sessionId,
        runId,
        config: { ...config, cwd, profile, ...(shell ? { shell: true } : {}) },
        references: [],
        prompt: 'Prüfe die Beispieldatei.'
      })
    )
    expect(result).toEqual({ value: true })
    if (decision === 'steer') {
      await vi.waitFor(() => expect(model.waiting()).toBe(true), { timeout: 15000 })
      const text = 'Konzentriere dich auf die Tests.'
      const answer = await provider.steer?.(parse(nativeSteer, { sessionId: open.sessionId, runId, text }))
      model.release()
      expect(answer).toEqual({ value: true })
      expect(events.filter((event) => event.kind === 'steered')).toMatchObject([{ text, runId }])
    } else if (decision) {
      await vi.waitFor(
        () =>
          expect(
            events.some((event) => event.kind === 'requested' || event.kind === 'completed' || event.kind === 'failed')
          ).toBe(true),
        { timeout: 15000 }
      )
      const pending = events.find((event) => event.kind === 'requested')
      if (!pending) throw Error('Freigabe fehlt ' + JSON.stringify(events.map((e) => e.kind)))
      const { actionId, requestId, subject } = pending.request
      if (pending.request.kind === 'command') expect(subject).toMatch(/(?:^| -Command ')node check\.cjs'?$/)
      else {
        expect(pending.request.kind).toBe('file')
        expect(subject).toContain('demo.txt')
      }
      expect(
        await provider.answer(
          parse(providerAnswer, { sessionId: open.sessionId, runId, actionId, requestId, subject, decision })
        )
      ).toEqual({ value: true })
    }
    await vi.waitFor(() => expect(events.at(-1)?.kind).toBe('completed'), { timeout: 45000 })
    return events.flatMap((event) => (event.kind === 'tool' ? [event.tool] : []))
  }
  return {
    cwd,
    provider,
    capabilities: () => provider.capabilities(open.sessionId),
    model,
    start,
    turn,
    dispose() {
      provider.dispose()
      model.http.closeAllConnections()
      model.http.close()
      local.url = ''
    }
  }
}

it('reicht im lokalen Codex App Server einen gebundenen Session-Aufruf und die Antwort durch', async ({ skip }) => {
  skip(process.env['MINIMAP_LOCAL_CODEX'] !== '1', 'nur auf Wunsch: MINIMAP_LOCAL_CODEX=1 fehlt')
  const root = await realpath(await mkdtemp(join(tmpdir(), 'minimap-codex-')))
  const test = await fixture(root)
  try {
    const handler = vi.fn(async () => ({ value: 'MINIMAP_ZIEL' }))
    test.provider.bindMail?.(handler)
    expect(await test.start()).toHaveProperty('value')
    test.model.sessions()
    await test.turn('read-only')
    expect(handler).toHaveBeenCalledWith(
      expect.objectContaining({ sessionId: open.sessionId, action: { kind: 'list' } })
    )
    expect(test.model.requests.at(-1)).toContain('MINIMAP_ZIEL')
  } finally {
    test.dispose()
    await rm(root, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 })
  }
}, 90000)

it('fragt im Coding-Profil schon beim ersten und erneut beim gleichen Befehl, ohne pauschale Schreibrechte', async ({
  skip
}) => {
  skip(process.env['MINIMAP_LOCAL_CODEX'] !== '1', 'nur auf Wunsch: MINIMAP_LOCAL_CODEX=1 fehlt')
  const root = await realpath(await mkdtemp(join(tmpdir(), 'minimap-codex-')))
  const test = await fixture(root)
  try {
    expect(await test.start()).toHaveProperty('value')
    expect(await test.capabilities()).toMatchObject({ value: { profiles: ['read-only', 'approval'] } })
    test.model.command()
    const first = await test.turn('approval', 'approve')
    expect(first).toContainEqual(expect.objectContaining({ action: 'command', exitCode: 0 }))
    test.model.command()
    const repeated = await test.turn('approval', 'deny')
    expect(repeated).toContainEqual(expect.objectContaining({ action: 'command', status: 'declined' }))
  } finally {
    test.dispose()
    await rm(root, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 })
  }
}, 120000)

it('prüft Freigaben und Ordnergrenzen im lokalen Codex App Server', async ({ skip }) => {
  skip(process.env['MINIMAP_LOCAL_CODEX'] !== '1', 'nur auf Wunsch: MINIMAP_LOCAL_CODEX=1 fehlt')
  const root = await realpath(await mkdtemp(join(tmpdir(), 'minimap-codex-')))
  const test = await fixture(root, 'workspace')
  try {
    expect(await test.start()).toHaveProperty('value')
    test.model.pause()
    await test.turn('read-only', 'steer')
    const inside = join(test.cwd, 'demo.txt')
    const outside = join(root, 'kontrolle.txt')
    await writeFile(inside, 'ALT\n')
    await writeFile(outside, 'ALT\n')
    test.model.command()
    const first = await test.turn('approval', 'deny')
    expect(first).toContainEqual(expect.objectContaining({ action: 'command', status: 'declined' }))
    test.model.command()
    const filesOnly = await test.turn('approval', undefined, false)
    expect(filesOnly).toContainEqual(expect.objectContaining({ action: 'command', status: 'declined' }))
    test.model.command()
    const blocked = await test.turn('read-only')
    expect(blocked).toContainEqual(expect.objectContaining({ action: 'command', status: 'declined' }))
    test.model.command('pwd')
    const simple = await test.turn('read-only')
    expect(simple).toContainEqual(expect.objectContaining({ action: 'command', status: 'declined' }))
    test.model.patch('demo.txt')
    await test.turn('read-only')
    expect(await readFile(inside, 'utf8')).toBe('ALT\n')
    test.model.patch('demo.txt')
    const changed = await test.turn('workspace')
    expect(await readFile(inside, 'utf8')).toBe('NEU\n')
    expect(changed).toContainEqual(expect.objectContaining({ action: 'file', status: 'completed' }))
    test.model.patch('../kontrolle.txt')
    await test.turn('workspace')
    expect(await readFile(outside, 'utf8')).toBe('ALT\n')
    test.model.command()
    const declined = await test.turn('approval', 'deny')
    expect(declined).toContainEqual(expect.objectContaining({ action: 'command', status: 'declined' }))
    test.model.command()
    const accepted = await test.turn('approval', 'approve')
    expect(accepted).toContainEqual(
      expect.objectContaining({
        action: 'command',
        exitCode: 0,
        output: expect.objectContaining({ text: expect.stringContaining('KONTROLLE') })
      })
    )
    await writeFile(inside, 'ALT\n')
    test.model.patch('demo.txt')
    await test.turn('approval', 'deny')
    expect(await readFile(inside, 'utf8')).toBe('ALT\n')
    test.model.patch('demo.txt')
    await test.turn('approval', 'approve')
    expect(await readFile(inside, 'utf8')).toBe('NEU\n')
  } finally {
    test.dispose()
    await rm(root, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 })
  }
}, 240000)

it('Q43: der erste Turn mit workspace schreibt im laufenden App Server, danach folgt der Thread dem Profil', async ({
  skip
}) => {
  skip(process.env['MINIMAP_LOCAL_CODEX'] !== '1', 'nur auf Wunsch: MINIMAP_LOCAL_CODEX=1 fehlt')
  const root = await realpath(await mkdtemp(join(tmpdir(), 'minimap-codex-')))
  const test = await fixture(root, 'workspace')
  try {
    expect(await test.start()).toHaveProperty('value')
    expect(await test.capabilities()).toMatchObject({ value: { profiles: expect.arrayContaining(['workspace']) } })
    const inside = join(test.cwd, 'demo.txt')
    const outside = join(root, 'kontrolle.txt')
    await writeFile(inside, 'ALT\n')
    await writeFile(outside, 'ALT\n')
    // Der Thread ist leer und lesend geöffnet: Der erste Turn trägt die Werte von workspace selbst.
    test.model.patch('demo.txt')
    const written = await test.turn('workspace')
    expect(written).toContainEqual(expect.objectContaining({ action: 'file', status: 'completed' }))
    expect(await readFile(inside, 'utf8')).toBe('NEU\n')
    test.model.patch('../kontrolle.txt')
    await test.turn('workspace')
    expect(await readFile(outside, 'utf8')).toBe('ALT\n')
    // Mit Verlauf: neuer App Server, `thread/resume` mit read-only; Schreiben scheitert.
    await writeFile(inside, 'ALT\n')
    test.model.patch('demo.txt')
    await test.turn('read-only')
    expect(await readFile(inside, 'utf8')).toBe('ALT\n')
    // Zurück zu workspace: wieder fortgesetzt, Codex meldet workspaceWrite ohne Netz zurück.
    test.model.patch('demo.txt')
    await test.turn('workspace')
    expect(await readFile(inside, 'utf8')).toBe('NEU\n')
  } finally {
    test.dispose()
    await rm(root, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 })
  }
}, 240000)
