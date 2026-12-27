/**
 * Echtprüfung Ticket agent-driven-interactions/25: der Codex-Adapter (`createCodex`, `localServer`, `bind`,
 * `codexInteractions`) gegen die echte `codex`-CLI 0.175.0 in einem isolierten `CODEX_HOME` unter dem Scratchpad,
 * mit dem echten Zusammenbau der Interaktionen (Gateway, Pipe, Controller, gebündelter MCP-Prozess) aus
 * `parts.testutil.ts`. Kein `~/.codex`, kein Login, kein Zugang: Das ACCESS_TOKEN ist ein Platzhalter, der Katalog
 * der Modelle ein fester Eintrag. Die Werkzeuge ruft dieses Skript über `mcpServer/tool/call` desselben
 * App-Servers wie ein Modell im Zug, und in Schritt 4L ruft ein lokales Skriptmodell (Responses-Endpunkt auf
 * 127.0.0.1, wie `local-runtime.test.ts`) sie im echten Zug über `functions.exec` auf. Einen Zug an api.openai.com
 * gibt es nur mit `SPIKE25_TURN=1` (er scheitert ohne
 * Anmeldung und wird nur so festgehalten).
 *
 * Aufruf über `run.mjs` (bündelt mit Vite und startet mit TMP/TEMP im Scratchpad).
 */
import { execFileSync } from 'node:child_process'
import { once } from 'node:events'
import { createServer } from 'node:http'
import { existsSync, mkdirSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import * as v from 'valibot'
import { localServer, type Pipe } from '@src/main/adapters/codex/process'
import { createCodex } from '@src/main/adapters/codex/provider'
import { threadConfig } from '@src/main/adapters/codex/interactions'
import type { Backend } from '@src/main/adapters/codex/runtime'
import type { InteractionLaunch, PreparedInteractions } from '@src/main/ports/interaction-launch'
import { INTERACTIONS_SERVER, INTERACTIONS_TOKEN_VARIABLE } from '@src/shared/interactions/mcp'
import { nativeOpen, nativeResume, nativeStart } from '@src/shared/sessions/native-provider'
import type { NativeEvent } from '@src/shared/sessions/native-session'
import { SERVER_SCRIPT } from '@tests/unit/main/interaction-mcp/server-bundle.testutil'
import { build } from 'vite'
import { dirname } from 'node:path'
import {
  interactionId,
  sameQuestion,
  startApp,
  until,
  watched
} from '@tests/unit/main/ipc/plugins/interactions/parts.testutil'

const scratch = process.env['SPIKE25_SCRATCH']!
const evidenceFile = process.env['SPIKE25_EVIDENCE']!
const home = join(scratch, 't25-home')
const MODEL = 'gpt-6.2-sol'
const ACCOUNT = 'spike25a'
const SESSION = 'cccccccc-2525-4525-8525-252525252525'
const OTHER = 'dddddddd-2525-4525-8525-252525252525'
const PLACEHOLDER = 'spike25-kein-zugang'

const evidence: { step: string; ms: number; value: unknown }[] = []
const tokens: string[] = []
const secrets = () => [...tokens, PLACEHOLDER]
const t0 = Date.now()
let pipeAddress = ''
function redact(text: string) {
  let out = text
  for (const secret of secrets()) out = out.replaceAll(secret, '<TOKEN>')
  if (pipeAddress) out = out.replaceAll(JSON.stringify(pipeAddress).slice(1, -1), '<PIPE>').replaceAll(pipeAddress, '<PIPE>')
  for (const base of [scratch, process.env['USERPROFILE'] ?? '']) {
    if (!base) continue
    out = out.replaceAll(JSON.stringify(base).slice(1, -1), '<BASE>').replaceAll(base, '<BASE>')
  }
  return out
}
function note(step: string, value: unknown) {
  const entry = { step, ms: Date.now() - t0, value: JSON.parse(redact(JSON.stringify(value ?? null))) }
  evidence.push(entry)
  console.log(step, JSON.stringify(entry.value).slice(0, 400))
}

/** Prozesse, die dieses Skript (über codex.exe) gestartet hat. */
function processes() {
  const script = `Get-CimInstance Win32_Process | Select-Object ProcessId,ParentProcessId,Name,CommandLine | ConvertTo-Json -Compress`
  const all = v.parse(
    v.array(v.object({ ProcessId: v.number(), ParentProcessId: v.number(), Name: v.string(), CommandLine: v.nullable(v.string()) })),
    JSON.parse(execFileSync('powershell', ['-NoProfile', '-Command', script], { encoding: 'utf8', maxBuffer: 64e6 }))
  )
  const codex = all.filter((each) => each.ParentProcessId === process.pid && /codex/i.test(each.Name))
  const servers = all.filter((each) => each.CommandLine?.includes(SERVER_SCRIPT) && /node/i.test(each.Name))
  return {
    codex: codex.map((each) => each.ProcessId),
    servers: servers.map((each) => ({ pid: each.ProcessId, parent: each.ParentProcessId, underCodex: codex.some((c) => c.ProcessId === each.ParentProcessId) }))
  }
}

/** Ein abgehörtes Rohr: Was der Adapter sendet und empfängt, plus eigene Aufrufe mit Text-IDs. */
type Tap = ReturnType<typeof tapPipe>
const taps: Tap[] = []
function tapPipe(pipe: Pipe) {
  const mine = new Map<string, (message: Record<string, unknown>) => void>()
  const outgoing: { id?: unknown; method?: unknown; params?: unknown }[] = []
  const incoming: Record<string, unknown>[] = []
  let next = 0
  const tapped: Pipe = {
    ...pipe,
    send(line) {
      outgoing.push(JSON.parse(line))
      pipe.send(line)
    },
    listen(line, end) {
      pipe.listen((raw) => {
        const message = JSON.parse(raw) as Record<string, unknown>
        const id = message['id']
        if (typeof id === 'string' && id.startsWith('spike-') && !message['method']) {
          mine.get(id)?.(message)
          mine.delete(id)
          return
        }
        incoming.push(message)
        line(raw)
      }, end)
    }
  }
  return {
    pipe: tapped,
    outgoing,
    incoming,
    /** Die Antwort auf die Anfrage des Adapters mit dieser Methode (die letzte). */
    replyTo(method: string) {
      const sent = outgoing.filter((each) => each.method === method).at(-1)
      return sent && incoming.find((each) => each['id'] === sent.id && !each['method'])
    },
    call(method: string, params: unknown, ms = 60_000): Promise<Record<string, unknown>> {
      const id = `spike-${++next}`
      return new Promise((done) => {
        const timer = setTimeout(() => done({ timeout: true }), ms)
        mine.set(id, (message) => {
          clearTimeout(timer)
          done(message)
        })
        pipe.send(JSON.stringify({ id, method, params }))
      })
    }
  }
}

const replySchema = v.object({
  result: v.object({ isError: v.optional(v.nullable(v.boolean())), structuredContent: v.nullish(v.record(v.string(), v.unknown())) })
})
/** Ein Werkzeug von `minimap-interactions` über den App-Server, wie ein Modell es im Zug ruft. */
async function tool(tap: Tap, threadId: string, name: string, args: Record<string, unknown>) {
  const reply = await tap.call('mcpServer/tool/call', { threadId, server: INTERACTIONS_SERVER, tool: name, arguments: args })
  const parsed = v.safeParse(replySchema, reply)
  if (!parsed.success) return { isError: true, structured: {} as Record<string, unknown>, raw: reply }
  return { isError: parsed.output.result.isError === true, structured: parsed.output.result.structuredContent ?? {}, raw: reply }
}

/** Alle Dateien unter `folder` nach den Tokens durchsuchen (Rollouts, Verlauf, Protokolle, Datenbanken). */
function leaks(folder: string) {
  const found: string[] = []
  let files = 0
  if (!existsSync(folder)) return { files, found, missing: true }
  const walk = (dir: string) => {
    for (const name of readdirSync(dir)) {
      const path = join(dir, name)
      const info = statSync(path)
      if (info.isDirectory()) walk(path)
      else if (info.size < 64e6) {
        files++
        const data = readFileSync(path)
        for (const token of tokens) if (data.includes(token)) found.push(path)
      }
    }
  }
  walk(folder)
  return { files, found }
}

/**
 * Ein Skriptmodell als Responses-Endpunkt: Jede Anfrage bekommt den nächsten Eintrag der Liste als `exec`-Aufruf
 * (JavaScript im Code-Modus von Codex 0.175.0), ohne Eintrag eine Schlussnachricht. Die Anfragen werden gemerkt.
 */
function localModel() {
  const bodies: string[] = []
  const script: string[] = []
  let count = 0
  const http = createServer((req, res) => {
    let body = ''
    req.setEncoding('utf8')
    req.on('data', (part: string) => (body += part))
    req.on('end', () => {
      if (!req.url?.endsWith('/responses')) {
        res.writeHead(404).end()
        return
      }
      bodies.push(body)
      const id = 'resp_' + ++count
      const code = script.shift()
      const item = code
        ? { type: 'custom_tool_call', id: 'ctc_' + count, call_id: 'exec_' + count, name: 'exec', input: code, status: 'completed' }
        : { type: 'message', role: 'assistant', id: 'msg_' + count, content: [{ type: 'output_text', text: 'FERTIG', annotations: [] }] }
      const chunks = [
        { type: 'response.created', response: { id, status: 'in_progress', output: [] } },
        { type: 'response.output_item.added', output_index: 0, item },
        { type: 'response.output_item.done', output_index: 0, item },
        { type: 'response.completed', response: { id, status: 'completed', output: [item] } }
      ]
      res.writeHead(200, { 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-cache' })
      res.end(chunks.map((chunk) => 'event: ' + chunk.type + '\ndata: ' + JSON.stringify(chunk) + '\n\n').join(''))
    })
  })
  return { http, bodies, push: (code: string) => script.push(code) }
}

/** Das `exec`-Skript: anlegen, begrenzt warten, abrufen und bestätigen, alles über `tools` von Codex. */
function execScript(input: unknown) {
  return `// @exec: {"yield_time_ms": 90000}
const names = ALL_TOOLS.map((t) => t.name).filter((n) => n.includes('minimap'))
const find = (tool) => names.find((n) => n.endsWith(tool))
const data = (r) => (typeof r === 'string' ? JSON.parse(r) : r?.structuredContent ?? JSON.parse(r?.content?.[0]?.text ?? '{}'))
const created = data(await tools[find('create_interaction')](${JSON.stringify(input)}))
const waited = data(await tools[find('wait_for_response')]({ interactionId: created.interactionId, afterSequence: 0, waitMs: 25000 }))
const read = data(await tools[find('get_response')]({ interactionId: created.interactionId, afterSequence: 0, ackThrough: 1 }))
text(JSON.stringify({ names, created: created.interactionId, waited: { state: waited.state, cursor: waited.cursor, event: waited.event }, acknowledged: read.acknowledged }))`
}

async function main() {
  mkdirSync(home, { recursive: true })
  const model = process.env['SPIKE25_TURN'] === '1' ? undefined : localModel()
  if (model) {
    model.http.listen(0, '127.0.0.1')
    await once(model.http, 'listening')
    const address = model.http.address()
    if (!address || typeof address === 'string') throw new Error('Port fehlt')
    process.env['SPIKE25_MODEL_URL'] = `http://127.0.0.1:${address.port}/v1`
  }
  // Wie `bundleServer()`, nur mit dem Einstieg aus dem Worktree (das Bündel liegt nicht neben tests/).
  await build({
    configFile: false,
    logLevel: 'warn',
    build: {
      ssr: process.env['SPIKE25_SERVER_ENTRY']!,
      outDir: dirname(SERVER_SCRIPT),
      emptyOutDir: true,
      minify: false,
      rollupOptions: { output: { format: 'es', entryFileNames: 'server.mjs' } }
    },
    ssr: { noExternal: true, target: 'node' }
  })
  const app = await startApp()
  const prepared: PreparedInteractions[] = []
  const launch: InteractionLaunch = {
    async prepare(run) {
      const next = await app.launch!.prepare(run)
      if (next) {
        prepared.push(next)
        const entry = next.servers[INTERACTIONS_SERVER]!
        tokens.push(entry.env[INTERACTIONS_TOKEN_VARIABLE]!)
        pipeAddress = Object.entries(entry.env).find(([key]) => key !== INTERACTIONS_TOKEN_VARIABLE)?.[1] ?? pipeAddress
      }
      return next
    }
  }
  const real = localServer('win32', home, 'approval')
  const qualifiedOnly = await real()
  note('localServer (echte Erkennung)', 'reason' in qualifiedOnly ? qualifiedOnly : { ...qualifiedOnly, connect: undefined, identity: undefined })
  if ('reason' in qualifiedOnly) throw new Error(qualifiedOnly.reason)

  /** Wie die App, nur mit Platzhalter-Zugang und dem Flag, das dieser Nachweis setzen soll. */
  function backend(account: string): Backend {
    const current = async () => ({ token: PLACEHOLDER, account })
    return {
      access: { current, signIn: current, cancel: () => undefined, signingIn: () => false, signOut: async () => ({ reason: 'signed-out' }) },
      models: async () => ({ value: [MODEL] }),
      version: '0.0.0-spike25',
      server: async () => {
        const server = await real()
        if ('reason' in server) return server
        return {
          ...server,
          interactions: true,
          connect: async (who: string, token: string) => {
            const pipe = await server.connect(who, token)
            if (!pipe) return pipe
            const tap = tapPipe(pipe)
            taps.push(tap)
            return tap.pipe
          }
        }
      }
    }
  }
  const events: NativeEvent[] = []
  const provider = createCodex(backend(ACCOUNT), launch)
  const open = () =>
    provider.open(v.parse(nativeOpen, { sessionId: SESSION, accountId: ACCOUNT, cwd: app.projects.eins }), (e) => events.push(e))

  // 1. Neuer Thread mit config
  let at = Date.now()
  const opened = await open()
  const openMs = Date.now() - at
  if (!('value' in opened)) throw new Error('open: ' + opened.reason)
  const threadId = opened.value.threadId
  const first = taps.at(-1)!
  const startSent = first.outgoing.find((each) => each.method === 'thread/start')
  const startReply = first.replyTo('thread/start')
  const statusReply = first.replyTo('mcpServerStatus/list')
  const support = await provider.capabilities(v.parse(nativeOpen.entries.sessionId, SESSION))
  note('1 open (thread/start mit config)', {
    openMs,
    configKeys: Object.keys((startSent?.params as Record<string, Record<string, unknown>>)['config'] ?? {}),
    serverEntryKeys: Object.keys(
      ((startSent?.params as Record<string, Record<string, Record<string, unknown>>>)['config']?.['mcp_servers']?.[INTERACTIONS_SERVER] as object) ?? {}
    ),
    startReplyEchoesConfig: JSON.stringify(startReply ?? {}).includes('mcp_servers'),
    startReplyHasToken: tokens.some((token) => JSON.stringify(startReply ?? {}).includes(token)),
    thread: (startReply?.['result'] as Record<string, unknown> | undefined)?.['thread'] && {
      approvalPolicy: (startReply!['result'] as Record<string, unknown>)['approvalPolicy'],
      sandbox: (startReply!['result'] as Record<string, unknown>)['sandbox']
    },
    statusSent: first.outgoing.find((each) => each.method === 'mcpServerStatus/list')?.params,
    statusReply: summarizeStatus(statusReply),
    support: 'value' in support ? support.value.features.interactions : support,
    processes: processes(),
    methods: first.outgoing.map((each) => each.method)
  })

  // 2. Quick über den App-Server
  const choice = {
    requestKey: 'pilot',
    title: 'Wer testet zuerst?',
    content: { type: 'choice', question: 'Wer soll zuerst testen?', options: [{ id: 'pilot', label: 'Pilotteam' }, { id: 'all', label: 'Alle Nutzer' }] }
  }
  const caps = await tool(first, threadId, 'get_capabilities', {})
  note('2a get_capabilities', { isError: caps.isError, keys: Object.keys(caps.structured), provider: caps.structured['provider'] })
  for (const [name, input, reply, payload] of [
    ['Quick', choice, (id: ReturnType<typeof interactionId>) => app.answerQuick(id, 'pilot', 'antwort-25-quick'), 'optionId'],
    ['Custom', sameQuestion, (id: ReturnType<typeof interactionId>) => app.answer(id, 'side', 'antwort-25-custom'), 'layout']
  ] as const) {
    at = Date.now()
    const created = await tool(first, threadId, 'create_interaction', input)
    if (created.isError) {
      note(`${name} create_interaction`, created.raw)
      continue
    }
    const id = interactionId(created)
    const owner = app.controller.book().interactions[id]?.owner
    const waiting = watched(tool(first, threadId, 'wait_for_response', { interactionId: id, afterSequence: 0, waitMs: 30_000 }))
    await until(() => app.calls.running(SESSION, 'wait_for_response') === 1, 10_000)
    const sent = await reply(id)
    const answered = await waiting.promise
    const jobs = app.snapshot(app.projects.eins, id).jobs
    const read = await tool(first, threadId, 'get_response', { interactionId: id, afterSequence: 0, ackThrough: 1 })
    note(`2 ${name}`, {
      ms: Date.now() - at,
      owner,
      sent: 'sent' in sent ? sent.sent : sent,
      answered: { state: answered.structured['state'], cursor: answered.structured['cursor'], event: answered.structured['event'] },
      payloadKey: payload,
      jobsBeforeAck: jobs,
      ack: { acknowledged: read.structured['acknowledged'], events: read.structured['events'] },
      jobsAfterAck: app.snapshot(app.projects.eins, id).jobs
    })
  }

  // 3. Abrufweg ohne Push: kurzes Warten, Antwort später gespeichert, Codex erfährt nichts von selbst
  const late = interactionId(await tool(first, threadId, 'create_interaction', { ...sameQuestion, requestKey: 'spaet' }))
  const pending = await tool(first, threadId, 'wait_for_response', { interactionId: late, afterSequence: 0, waitMs: 50 })
  const before = first.outgoing.length
  const stored = await app.answer(late, 'top', 'spaet-25')
  await new Promise((done) => setTimeout(done, 1500))
  const pushed = first.outgoing.slice(before).map((each) => each.method)
  const pulled = await tool(first, threadId, 'get_response', { interactionId: late, afterSequence: 0, ackThrough: 1 })
  note('3 Abrufweg', {
    pending: { state: pending.structured['state'], cursor: pending.structured['cursor'] },
    stored: 'sent' in stored ? stored.sent : stored,
    adapterMethodsAfterAnswer: pushed,
    notificationsAfterAnswer: first.incoming.slice(-5).map((each) => each['method']),
    pulled: { acknowledged: pulled.structured['acknowledged'], events: pulled.structured['events'] }
  })

  // 4. Optional: ein echter Modellzug (ohne Anmeldung erwartet: Fehler)
  if (process.env['SPIKE25_TURN'] === '1') {
    const started = await provider.start(
      v.parse(nativeStart, {
        sessionId: SESSION,
        runId: 'zug-25',
        prompt: 'Call the MCP tool get_capabilities of the server minimap-interactions once, then reply DONE.',
        references: [],
        config: { cwd: app.projects.eins, model: MODEL, profile: 'read-only', effort: 'low' }
      })
    )
    await until(() => events.some((e) => e.kind === 'completed' || e.kind === 'failed'), 120_000).catch(() => undefined)
    note('4 Modellzug', {
      started,
      events: events.map((e) => ({ kind: e.kind, ...('reason' in e && { reason: e.reason }) })),
      serverRequests: first.incoming.filter((each) => each['method'] && each['id'] !== undefined).map((each) => each['method'])
    })
  }

  // 4L. Echter Zug mit lokalem Skriptmodell: Quick und Custom über `functions.exec` unter approvalPolicy untrusted
  if (model) {
    for (const [name, input, optionId] of [
      ['Quick', { ...choice, requestKey: 'modell-quick' }, 'all'],
      ['Custom', { ...sameQuestion, requestKey: 'modell-custom' }, 'top']
    ] as const) {
      events.length = 0
      const known = new Set(Object.keys(app.controller.book().interactions))
      const requestsBefore = first.incoming.filter((each) => each['method'] && each['id'] !== undefined).length
      const sentBefore = first.outgoing.length
      const bodiesBefore = model.bodies.length
      model.push(execScript(input))
      at = Date.now()
      const runId = `modell-${name.toLowerCase()}`
      const started = await provider.start(
        v.parse(nativeStart, {
          sessionId: SESSION,
          runId,
          prompt: 'Frag den Nutzer über minimap-interactions.',
          references: [],
          config: { cwd: app.projects.eins, model: MODEL, profile: 'read-only', effort: 'low' }
        })
      )
      const waiting = await until(() => app.calls.running(SESSION, 'wait_for_response') === 1, 60_000).then(
        () => true,
        () => false
      )
      const id = Object.keys(app.controller.book().interactions).find((each) => !known.has(each))
      const sent = id && waiting
        ? name === 'Quick'
          ? await app.answerQuick(interactionId({ isError: false, structured: { interactionId: id } }), optionId, `modell-${name}`)
          : await app.answer(interactionId({ isError: false, structured: { interactionId: id } }), optionId, `modell-${name}`)
        : undefined
      await until(() => events.some((e) => e.kind === 'completed' || e.kind === 'failed'), 90_000).catch(() => undefined)
      const turnStart = first.outgoing.slice(sentBefore).find((each) => each.method === 'turn/start')?.params as Record<string, unknown> | undefined
      const output = model.bodies.slice(bodiesBefore + 1).map((body) => {
        const input = (JSON.parse(body) as { input?: { type?: string; output?: unknown }[] }).input ?? []
        return input.filter((each) => each.type === 'custom_tool_call_output').map((each) => each.output).at(-1)
      })
      note(`4L Modellzug ${name}`, {
        ms: Date.now() - at,
        started,
        approvalPolicy: turnStart?.['approvalPolicy'],
        sandboxPolicy: turnStart?.['sandboxPolicy'],
        waitingSeen: waiting,
        owner: id ? app.controller.book().interactions[id as keyof ReturnType<typeof app.controller.book>['interactions']]?.owner : undefined,
        sent: sent && 'sent' in sent ? sent.sent : sent,
        modelRequests: model.bodies.length - bodiesBefore,
        execOutput: output,
        serverRequests: first.incoming
          .filter((each) => each['method'] && each['id'] !== undefined)
          .slice(requestsBefore)
          .map((each) => each['method']),
        events: events.map((e) => ({ kind: e.kind, ...('reason' in e && { reason: e.reason }), ...('tool' in e && { tool: e.tool }) }))
      })
    }
  }

  // 5. Zweiter Schreiber: ein zweiter Adapter will denselben Thread
  const second = createCodex(backend(ACCOUNT), launch)
  const runsBefore = prepared.length
  const busy = await second.resume(
    v.parse(nativeResume, { sessionId: OTHER, accountId: ACCOUNT, cwd: app.projects.eins, threadId, sequence: 0, lastRun: null }),
    () => undefined
  )
  note('5 zweiter Schreiber', {
    busy,
    newGrants: prepared.length - runsBefore,
    resumeSent: taps.at(-1)!.outgoing.some((each) => each.method === 'thread/resume'),
    processes: processes()
  })
  second.dispose()

  // 6. Session schließen, dann fortsetzen in neuer App-Server-Instanz
  const tokenOfFirst = tokens.at(-1)!
  await provider.close(v.parse(nativeOpen.entries.sessionId, SESSION))
  await new Promise((done) => setTimeout(done, 1500))
  const afterClose = processes()
  at = Date.now()
  const resumed = await provider.resume(
    v.parse(nativeResume, { sessionId: SESSION, accountId: ACCOUNT, cwd: app.projects.eins, threadId, sequence: opened.value.sequence, lastRun: null }),
    (e) => events.push(e)
  )
  const resumeMs = Date.now() - at
  const third = taps.at(-1)!
  const resumeSupport = await provider.capabilities(v.parse(nativeOpen.entries.sessionId, SESSION))
  const afterResume = await tool(third, threadId, 'get_capabilities', {})
  note('6 resume mit config', {
    afterClose,
    resumed: 'value' in resumed ? { threadId: resumed.value.threadId === threadId } : resumed,
    resumeMs,
    newToken: tokens.at(-1) !== tokenOfFirst,
    resumeReplyError: (third.replyTo('thread/resume') ?? {})['error'],
    resumeSentConfig: !!(third.outgoing.find((each) => each.method === 'thread/resume')?.params as Record<string, unknown>)?.['config'],
    statusReply: summarizeStatus(third.replyTo('mcpServerStatus/list')),
    support: 'value' in resumeSupport ? resumeSupport.value.features.interactions : resumeSupport,
    toolAfterResume: { isError: afterResume.isError },
    processes: processes()
  })

  // 7. Ohne serverName: welche Server, startet ein zweiter Prozess?
  const unnamed = await third.call('mcpServerStatus/list', { threadId, detail: 'toolsAndAuthOnly' })
  await new Promise((done) => setTimeout(done, 1500))
  note('7 Status ohne serverName', { reply: summarizeStatus(unnamed), processes: processes() })
  await provider.close(v.parse(nativeOpen.entries.sessionId, SESSION))
  provider.dispose()

  // 8. Rohe Versuche in eigenem Konto: config.toml im isolierten Home mit eigenem Server (ergänzt oder ersetzt?),
  //    ein Eintrag ohne cwd (das Gateway weist ab?)
  const account = 'spike25b'
  const homeB = join(home, 'threads', account)
  mkdirSync(homeB, { recursive: true })
  const echo = process.env['SPIKE25_ECHO']!
  writeFileSync(
    join(homeB, 'config.toml'),
    `[mcp_servers.profil-echo]\ncommand = ${JSON.stringify(process.execPath)}\nargs = [${JSON.stringify(echo)}]\n`
  )
  const raw = await real()
  if ('reason' in raw) throw new Error(raw.reason)
  for (const variant of ['mit cwd', 'ohne cwd', 'cwd Unterordner', 'cwd außerhalb'] as const) {
    const pipe = await raw.connect(account, PLACEHOLDER)
    if (!pipe) throw new Error('connect')
    const tap = tapPipe(pipe)
    const lines: string[] = []
    tap.pipe.listen((line) => lines.push(line), () => undefined)
    await tap.call('initialize', { clientInfo: { name: 'Minimap', title: 'Minimap', version: '0.0.0' } })
    tap.pipe.send(JSON.stringify({ method: 'initialized' }))
    const run = await launch.prepare({ cwd: app.projects.zwei, sessionId: v.parse(nativeOpen.entries.sessionId, OTHER), runId: `roh-${variant}`, principal: 'codex' })
    const config = threadConfig(run!.servers, app.projects.zwei) as { mcp_servers: Record<string, Record<string, unknown>> }
    const entry = config.mcp_servers[INTERACTIONS_SERVER]!
    if (variant === 'ohne cwd') delete entry['cwd']
    if (variant === 'cwd Unterordner') {
      entry['cwd'] = join(app.projects.zwei, 'unter')
      mkdirSync(entry['cwd'], { recursive: true })
    }
    if (variant === 'cwd außerhalb') entry['cwd'] = homeB
    at = Date.now()
    const started = await tap.call('thread/start', { sandbox: 'read-only', approvalPolicy: 'never', cwd: app.projects.zwei, modelProvider: 'openai_chatgpt_plan', config })
    const startMs = Date.now() - at
    const thread = String(((started['result'] as Record<string, Record<string, unknown>>)?.['thread'])?.['id'])
    const named = await tap.call('mcpServerStatus/list', { threadId: thread, serverName: INTERACTIONS_SERVER, detail: 'toolsAndAuthOnly' })
    const namedMs = Date.now() - at
    const viaThread = await tool(tap, thread, 'list_interactions', {})
    // Der Profilserver hat kein `cwd`: In welchem Ordner startet Codex ihn?
    const echoed = await tap.call('mcpServer/tool/call', { threadId: thread, server: 'profil-echo', tool: 'ping', arguments: {} })
    const all = await tap.call('mcpServerStatus/list', { threadId: thread, detail: 'toolsAndAuthOnly' })
    await new Promise((done) => setTimeout(done, 1500))
    note(`8 roh ${variant}`, {
      startMs,
      namedMs,
      named: summarizeStatus(named),
      all: summarizeStatus(all),
      profileServerCwd: echoCwd(echoed, app.projects.zwei, homeB),
      tool: { isError: viaThread.isError, reason: viaThread.structured['reason'] ?? viaThread.structured['error'], text: JSON.stringify(viaThread.raw).slice(0, 300) },
      processes: processes()
    })
    await run!.release()
    pipe.close()
    await pipe.exited
  }

  // 9. Tokens in Dateien des isolierten Homes und in Antworten des App-Servers?
  const inReplies = taps.flatMap((tap) => tap.incoming).filter((each) => tokens.some((token) => JSON.stringify(each).includes(token))).length
  const rollouts = leaks(join(home, 'threads', ACCOUNT, 'sessions'))
  note('9 Tokens', { issued: tokens.length, rolloutFiles: rollouts.files, rolloutHits: rollouts.found.length, inAppServerMessages: inReplies, ...leaks(home), errors: app.errors.map(String) })
  await new Promise((done) => setTimeout(done, 1500))
  note('10 Ende', { processes: processes() })
  await app.dispose()
  model?.http.close()
}

/** Wo der Profilserver (ohne `cwd` im Eintrag) lief: im Ordner des Threads, im Home des App-Servers oder anderswo. */
function echoCwd(reply: Record<string, unknown>, thread: string, appServer: string) {
  const content = (reply['result'] as { content?: { text?: string }[] } | undefined)?.content?.[0]?.text
  const cwd = content ? String((JSON.parse(content) as { cwd?: unknown }).cwd) : undefined
  if (!cwd) return { error: reply['error'] ?? 'keine Antwort' }
  const same = (a: string, b: string) => a.toLowerCase() === b.toLowerCase()
  return same(cwd, thread) ? 'Ordner des Threads' : same(cwd, appServer) ? 'Ordner des App-Servers' : 'anderer Ordner'
}

function summarizeStatus(reply: Record<string, unknown> | undefined) {
  const result = reply?.['result'] as { data?: { name: string; runtimeStatus?: string; tools?: Record<string, unknown> }[] } | undefined
  if (!result) return { error: reply?.['error'] ?? 'keine Antwort', keys: reply && Object.keys(reply) }
  return {
    resultKeys: Object.keys(result),
    servers: (result.data ?? []).map((each) => ({ name: each.name, runtimeStatus: each.runtimeStatus, toolsType: Array.isArray(each.tools) ? 'array' : typeof each.tools, tools: Object.keys(each.tools ?? {}) }))
  }
}

await main().catch((error: unknown) => note('Abbruch', String(error instanceof Error ? error.stack : error)))
writeFileSync(evidenceFile, redact(JSON.stringify({ cli: 'codex-cli 0.175.0', platform: `${process.platform}-${process.arch}`, node: process.version, evidence }, null, 2)) + '\n')
process.exit(0)
