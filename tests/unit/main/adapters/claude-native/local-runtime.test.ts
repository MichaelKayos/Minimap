import { once } from 'node:events'
import { createServer } from 'node:http'
import { mkdtemp, mkdir, writeFile, readFile, rm, realpath } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join, isAbsolute } from 'node:path'
import { expect, it, vi } from 'vitest'
import { parse } from 'valibot'
import { runClaudePrint } from '@src/main/adapters/platform/claude-print-process'
import { nativeClaudeProvider } from '@src/main/adapters/claude-native'
import { environmentFiles } from '@src/main/adapters/node-files/text-files'
import type { Print } from '@src/main/adapters/claude-native/access'
import { nativeOpen, nativeStart, providerAnswer } from '@src/shared/sessions/native-provider'
import type { NativeEvent } from '@src/shared/sessions/native-session'
import { cliCallsOver } from '@tests/fakes/cli-calls'

// Keine Anmeldedaten übernehmen. Nur der Test leitet die echte CLI an einen
// lokalen Ersatz für die Messages-API und simuliert das angemeldete Konto.
const local = vi.hoisted(() => ({ url: '', root: '' }))
vi.mock('node:child_process', async (importOriginal) => {
  const original = await importOriginal<typeof import('node:child_process')>()
  return {
    ...original,
    spawn(file: string, args: string[], options: import('node:child_process').SpawnOptions) {
      if (file !== process.env['MINIMAP_LOCAL_CLAUDE']) return original.spawn(file, args, options)
      const home = local.root
      if (!home || !local.url.startsWith('http://127.0.0.1:')) throw Error('Kein Testprofil')
      const env = {
        PATH: process.env['PATH'],
        SYSTEMROOT: process.env['SYSTEMROOT'],
        WINDIR: process.env['WINDIR'],
        TEMP: home,
        TMP: home,
        HOME: home,
        USERPROFILE: home,
        APPDATA: home,
        LOCALAPPDATA: home,
        CLAUDE_CONFIG_DIR: join(home, 'cli'),
        ANTHROPIC_API_KEY: 'synthetic-local-only',
        ANTHROPIC_BASE_URL: local.url,
        CLAUDE_CODE_DISABLE_NONESSENTIAL_TRAFFIC: '1',
        DISABLE_AUTOUPDATER: '1'
      }
      return original.spawn(file, args, { ...options, env })
    }
  }
})
type Step = { name: string; input: object }
function response(num: number, model: string, step?: Step) {
  const msg = {
    id: 'msg_' + num,
    model,
    type: 'message',
    role: 'assistant',
    content: [],
    stop_reason: null,
    stop_sequence: null,
    usage: { input_tokens: 5, output_tokens: 1 }
  }
  const blocks = [
    { type: 'message_start', message: msg },
    {
      type: 'content_block_start',
      index: 0,
      content_block: step
        ? { type: 'tool_use', id: 'toolu_' + num, name: step.name, input: {} }
        : { type: 'text', text: '' }
    },
    {
      type: 'content_block_delta',
      index: 0,
      delta: step
        ? { type: 'input_json_delta', partial_json: JSON.stringify(step.input) }
        : { type: 'text_delta', text: 'FERTIG' }
    },
    { type: 'content_block_stop', index: 0 },
    {
      type: 'message_delta',
      delta: { stop_reason: step ? 'tool_use' : 'end_turn', stop_sequence: null },
      usage: { output_tokens: 4 }
    },
    { type: 'message_stop' }
  ]
  return blocks.map((b) => 'event: ' + b.type + '\ndata: ' + JSON.stringify(b) + '\n\n').join('')
}
async function backend() {
  const steps: Step[] = []
  const messages: string[] = []
  const server = createServer((req, res) => {
    if (!req.url?.startsWith('/v1/messages') || req.url.includes('count_tokens')) {
      res.writeHead(404).end()
      return
    }
    let body = ''
    req.setEncoding('utf8')
    req.on('data', (part: string) => {
      body += part
    })
    req.on('end', () => {
      messages.push(body)
      res.writeHead(200, { 'Content-Type': 'text/event-stream' })
      res.end(response(messages.length, JSON.parse(body).model, steps.shift()))
    })
  })
  server.listen(0, '127.0.0.1')
  await once(server, 'listening')
  const addr = server.address()
  if (!addr || typeof addr === 'string') throw Error('Port fehlt')
  local.url = 'http://127.0.0.1:' + addr.port
  return {
    steps,
    messages,
    close() {
      server.closeAllConnections()
      server.close()
    }
  }
}
function adapter(file: string) {
  const print: Print = async (args, options, stdout) => {
    if (args.includes('auth')) {
      stdout(
        JSON.stringify({
          loggedIn: true,
          authMethod: 'claude.ai',
          apiProvider: 'firstParty',
          email: 'studio@example.org',
          orgId: 'example',
          subscriptionType: 'pro'
        })
      )
      return { exitCode: 0, stderr: '' }
    }
    let pending = ''
    return runClaudePrint(
      file,
      args,
      {},
      options,
      (part) => {
        const lines = (pending + part).split('\n')
        pending = lines.pop() ?? ''
        for (const line of lines)
          stdout(line.replace('"apiKeySource":"ANTHROPIC_API_KEY"', '"apiKeySource":"none"') + '\n')
      },
      process.platform === 'win32'
    )
  }
  return nativeClaudeProvider(
    {
      id: process.platform === 'win32' ? 'win32' : process.platform === 'darwin' ? 'darwin' : 'linux',
      printClaude: print,
      claudeDir: () => local.root,
      managedSettingsDir: () => local.root,
      shellVariables: async () => ({})
    },
    { available: async () => true, permissions: async () => ({}) },
    environmentFiles,
    undefined,
    undefined,
    undefined,
    undefined,
    cliCallsOver(print)
  )
}

async function chat(file: string, cwd: string) {
  const provider = adapter(file)
  const connection = await provider.connection()
  if (connection.state !== 'ready') throw Error('Testkonto fehlt')
  const sessionId = crypto.randomUUID()
  const events: NativeEvent[] = []
  const opened = parse(nativeOpen, { sessionId, accountId: connection.accountId, cwd })
  const start = await provider.open(opened, (event) => events.push(event))
  expect(start).toHaveProperty('value')
  async function send(prompt: string, profile: string, image = false, shell = false) {
    events.length = 0
    const name = 'bild.png'
    const text =
      'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII='
    const skill = image ? (await provider.skills?.(opened.sessionId))?.versions?.[0] : undefined
    const request = parse(nativeStart, {
      sessionId,
      runId: crypto.randomUUID(),
      prompt,
      config: { model: 'sonnet', effort: null, profile, cwd, ...(shell ? { shell: true } : {}) },
      references: image
        ? [
            { kind: 'attachment', name },
            { kind: 'skill', id: 'review', version: skill?.version }
          ]
        : [],
      contents: image ? [{ index: 0, text }] : []
    })
    expect(await provider.start(request)).toEqual({ value: true })
  }
  async function answer(kind: string, decision: string) {
    await vi.waitFor(
      () => expect(events.some((event) => event.kind === 'requested' && event.request.kind === kind)).toBe(true),
      { timeout: 15000 }
    )
    const event = events.find((event) => event.kind === 'requested' && event.request.kind === kind)
    if (event?.kind !== 'requested') throw Error('Anfrage fehlt')
    const { actionId, requestId, subject } = event.request
    if (kind === 'command') expect(subject).toBe('node check.cjs')
    const input = parse(providerAnswer, {
      sessionId,
      runId: event.runId,
      actionId,
      requestId,
      subject,
      decision,
      ...(decision === 'reply' ? { text: 'A' } : {})
    })
    expect(await provider.answer(input)).toEqual({ value: true })
    expect(await provider.answer(input)).toHaveProperty('reason')
  }
  async function end() {
    await vi.waitFor(() => expect(events.at(-1)?.kind).toMatch(/^(failed|completed|connection-lost)$/), {
      timeout: 20000
    })
    return events.at(-1)?.kind
  }
  return { events, send, answer, end, dispose: provider.dispose }
}
const binary = process.env['MINIMAP_LOCAL_CLAUDE']
it('führt Lesen, Rückfrage, Dateifreigabe und Fortsetzung mit echter CLI und lokalem Modell aus', async ({ skip }) => {
  skip(!binary, 'nur auf Wunsch: MINIMAP_LOCAL_CLAUDE nennt keine CLI')
  if (!binary || !isAbsolute(binary)) throw Error('Absoluter CLI-Pfad fehlt')
  const root = await realpath(await mkdtemp(join(tmpdir(), 'minimap-claude-')))
  local.root = root
  const cwd = join(root, 'projekt')
  await mkdir(cwd)
  const dir = join(cwd, '.claude', 'skills', 'review')
  await mkdir(dir, { recursive: true })
  await writeFile(join(dir, 'SKILL.md'), 'Prüfe die Testdatei. SKILL_LOCAL_OK')
  const path = join(cwd, 'demo.txt')
  await writeFile(path, 'ALT\n')
  const api = await backend()
  const test = await chat(binary, cwd)
  try {
    const read = { name: 'Read', input: { file_path: path } }
    const write = { name: 'Edit', input: { file_path: path, old_string: 'ALT', new_string: 'NEU' } }
    api.steps.push(read, write, {
      name: 'AskUserQuestion',
      input: {
        questions: [
          {
            question: 'Auswahl?',
            header: 'Test',
            multiSelect: false,
            options: [
              { label: 'A', description: 'Eins' },
              { label: 'B', description: 'Zwei' }
            ]
          }
        ]
      }
    })
    await test.send('Erster Auftrag', 'approval', true)
    await test.answer('file', 'approve')
    await test.answer('question', 'reply')
    expect(await test.end()).toBe('completed')
    expect(await readFile(path, 'utf8')).toBe('NEU\n')
    expect(api.messages[0]).toContain('image/png')
    expect(api.messages[0]).toContain('SKILL_LOCAL_OK')
    expect(test.events).toContainEqual(
      expect.objectContaining({
        kind: 'tool',
        tool: expect.objectContaining({ action: 'file', status: 'completed' })
      })
    )
    api.steps.push(read, { name: 'Write', input: { file_path: path, content: 'NICHT SCHREIBEN' } })
    await test.send('Zweiter Auftrag', 'approval')
    await test.answer('file', 'deny')
    expect(await test.end()).toBe('failed')
    expect(await readFile(path, 'utf8')).toBe('NEU\n')
    expect(api.messages.at(-1)).toContain('Erster Auftrag')
    await checkCommands(test, api.steps, cwd)
    await test.send('Kontrolle', 'read-only')
    expect(await test.end()).toBe('completed')
    const tools = JSON.parse(api.messages.at(-1)!).tools.map((item: { name: string }) => item.name)
    expect(tools).toContain('Read')
    for (const name of ['Edit', 'Write']) expect(tools).not.toContain(name)
    const outside = join(root, 'extern.txt')
    await writeFile(outside, 'PRIVAT_AUSSERHALB')
    api.steps.push({ name: 'Read', input: { file_path: outside } })
    await test.send('Grenze', 'read-only')
    await test.end()
    expect(api.messages.at(-1)).not.toContain('PRIVAT_AUSSERHALB')
    expect(test.events.some((event) => event.kind === 'tool' && event.tool.status === 'completed')).toBe(false)
    api.steps.push({ name: 'Bash', input: { command: 'node check.cjs' } })
    await test.send('Nur lesen', 'read-only')
    const state = await test.end()
    // Nach einem früheren Bash-Aufruf kann dessen Beschreibung im Modellkontext
    // bleiben. Entscheidend sind das Verweigern und die unveränderte Zählerdatei.
    expect(state).toBe('failed')
    expect(test.events.some((event) => event.kind === 'requested')).toBe(false)
    expect(await readFile(join(cwd, 'count.txt'), 'utf8')).toBe('1')
    await test.send('Weiterlesen', 'read-only')
    expect(await test.end()).toBe('completed')
  } finally {
    test.dispose()
    api.close()
    local.url = ''
    local.root = ''
    await rm(root, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 })
  }
}, 160000)

async function checkCommands(test: Awaited<ReturnType<typeof chat>>, steps: Step[], cwd: string) {
  const marker = join(cwd, 'count.txt')
  await writeFile(marker, '')
  await writeFile(join(cwd, 'check.cjs'), "require('node:fs').appendFileSync('count.txt','1');console.log('TEST_OK')")
  const command = { name: 'Bash', input: { command: 'node check.cjs' } }
  for (const decision of ['approve', 'deny']) {
    steps.push(command)
    await test.send('Ausführung prüfen', 'approval', false, true)
    await test.answer('command', decision)
    expect(await test.end()).toBe(decision === 'approve' ? 'completed' : 'failed')
    expect(await readFile(marker, 'utf8')).toBe('1')
    if (decision === 'approve') {
      expect(test.events).toContainEqual(
        expect.objectContaining({
          kind: 'tool',
          tool: expect.objectContaining({
            action: 'command',
            status: 'completed',
            output: expect.objectContaining({ text: expect.stringContaining('TEST_OK') })
          })
        })
      )
    }
  }
}
