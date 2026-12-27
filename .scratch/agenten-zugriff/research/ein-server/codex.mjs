// Codex App Server wie in src/main/adapters/codex/process.ts, mit leerem, eigenem CODEX_HOME und ohne Anmeldung.
// An Stelle des Modells antwortet ein lokaler HTTP-Endpunkt (Responses API als SSE): Er hält fest, welche Werkzeuge
// Codex dem Modell anbietet, und ruft das Werkzeug auf, das der Turn nennt. Kein Kontingent, kein echtes Modell.
// Aufruf: SPIKE_DIR=… CODEX_JS=<…/@openai/codex/bin/codex.js> node codex.mjs <thread|c|projekt-thread|projekt-c> [url|url-fremd|tuer|aus] [json]
//   thread: config.mcp_servers in thread/start und thread/resume · c: -c … env_vars (heute)
//   projekt-*: dazu nennt .codex/config.toml des vertrauten Arbeitsordners `minimap` mit der Marke `projekt`;
//   der zweite Wert ändert diesen Eintrag: `url` (HTTP statt stdio), `url-fremd` (dasselbe, Ordner nicht vertraut), `tuer` (eigenes MINIMAP_AGENT_DOOR), `aus` (enabled = false);
//   der dritte ergänzt Minimaps Eintrag im Thread, etwa '{"enabled":true}'
import { spawn } from 'node:child_process'
import { createInterface } from 'node:readline'
import { createServer } from 'node:http'
import { mkdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { SERVER, TOKEN, WAKE_TOKEN, cleanEnv, killTree, run, sleep, until } from './common.mjs'

const [way, kind, more = '{}'] = process.argv.slice(2)
const viaThread = way.endsWith('thread')
const project = way.startsWith('projekt')
const r = run(['codex', way, kind, more !== '{}' && 'ergaenzt'].filter(Boolean).join('-'))
const home = join(r.dir, 'codex-home')
mkdirSync(home)
const steps = []
const step = (name, data) => {
  steps.push({ step: name, ...data })
  r.note('steps.jsonl', { at: new Date().toISOString(), step: name, ...data })
}

// --- das Ersatzmodell ---
let wanted // Werkzeug, das die nächste Antwort aufruft
const offered = [] // je Anfrage die Namen der angebotenen MCP-Werkzeuge
const namesOf = (tools = []) =>
  tools.flatMap((t) =>
    t.type === 'namespace' ? (t.tools ?? []).map((x) => `${t.name}/${x.name}`) : [t.name ?? t.type]
  )
const http = createServer((req, res) => {
  let body = ''
  req
    .on('data', (d) => (body += d))
    .on('end', () => {
      if (!req.url.endsWith('/responses')) return res.writeHead(404).end()
      let parsed = {}
      try {
        parsed = JSON.parse(body)
      } catch {
        /* komprimiert? */
      }
      r.note('model-requests.jsonl', { url: req.url, encoding: req.headers['content-encoding'], tools: parsed.tools })
      const names = namesOf(parsed.tools)
      offered.push(names.filter((n) => /minimap/.test(n)))
      const hit = wanted && names.find((n) => n.endsWith(wanted.name))
      const id = 'r' + offered.length
      let item = {
        type: 'message',
        role: 'assistant',
        id: 'm' + id,
        content: [{ type: 'output_text', text: wanted ? `kein Werkzeug ${wanted.name}` : 'fertig' }]
      }
      if (hit) {
        const [namespace, name] = hit.includes('/') ? hit.split('/') : [undefined, hit]
        item = {
          type: 'function_call',
          id: 'f' + id,
          call_id: 'c' + id,
          name,
          ...(namespace && { namespace }),
          arguments: JSON.stringify(wanted.args ?? {})
        }
      }
      wanted = undefined
      res.writeHead(200, { 'content-type': 'text/event-stream' })
      const sse = (type, data) => res.write(`event: ${type}\ndata: ${JSON.stringify({ type, ...data })}\n\n`)
      sse('response.created', { response: { id } })
      sse('response.output_item.done', { output_index: 0, item })
      sse('response.completed', {
        response: {
          id,
          usage: {
            input_tokens: 1,
            input_tokens_details: null,
            output_tokens: 1,
            output_tokens_details: null,
            total_tokens: 2
          }
        }
      })
      res.end()
    })
})
await new Promise((d) => http.listen(0, '127.0.0.1', d))
const toml = (v) => JSON.stringify(v)
writeFileSync(
  join(home, 'config.toml'),
  [
    'model = "probe-model"',
    'model_provider = "probe"',
    '[model_providers.probe]',
    'name = "probe"',
    `base_url = "http://127.0.0.1:${http.address().port}/v1"`,
    'wire_api = "responses"',
    'requires_openai_auth = false',
    'supports_websockets = false',
    ...(project && kind !== 'url-fremd' ? [`[projects.${toml(r.work)}]`, 'trust_level = "trusted"'] : [])
  ].join('\n') + '\n'
)
if (project) {
  mkdirSync(join(r.work, '.codex'))
  const stdio = [`command = ${toml(process.execPath)}`, `args = [${toml(SERVER)}, ${toml(r.serverLog)}, "projekt"]`]
  const entry = kind?.startsWith('url')
    ? ['url = "http://127.0.0.1:9/mcp"']
    : [...stdio, ...(kind === 'aus' ? ['enabled = false'] : [])]
  const extra = kind?.startsWith('url')
    ? []
    : [
        '[mcp_servers.minimap.env]',
        kind === 'tuer' ? 'MINIMAP_AGENT_DOOR = "fremde-tuer"' : 'MINIMAP_PROJEKT_EXTRA = "1"'
      ]
  writeFileSync(join(r.work, '.codex', 'config.toml'), ['[mcp_servers.minimap]', ...entry, ...extra].join('\n') + '\n')
}

// --- App Server ---
const threadConfig = (mark, token) => ({
  mcp_servers: {
    minimap: {
      command: process.execPath,
      args: [SERVER, r.serverLog, mark],
      env: { MINIMAP_AGENT_TOKEN: token, MINIMAP_AGENT_DOOR: 'probe-door' },
      cwd: r.work,
      default_tools_approval_mode: 'approve',
      ...JSON.parse(more)
    }
  }
})
function appServer(mark, token) {
  const args = [process.env.CODEX_JS, 'app-server', '--listen', 'stdio://']
  if (!viaThread) {
    const own = {
      command: process.execPath,
      args: [SERVER, r.serverLog, mark],
      env_vars: ['MINIMAP_AGENT_TOKEN', 'MINIMAP_AGENT_DOOR']
    }
    for (const [k, v] of Object.entries(own)) args.push('-c', `mcp_servers.minimap.${k}=${JSON.stringify(v)}`)
  }
  const env = cleanEnv({
    CODEX_HOME: home,
    ...(!viaThread && { MINIMAP_AGENT_TOKEN: token, MINIMAP_AGENT_DOOR: 'probe-door' })
  })
  const child = spawn(process.execPath, args, { cwd: r.work, env, stdio: ['pipe', 'pipe', 'pipe'] })
  step('app-server', { tokenInArgs: args.some((a) => a.includes('mma_')) })
  let next = 1
  const waiting = new Map()
  const seen = []
  child.stderr.on('data', (d) => r.note('stderr.log', String(d)))
  createInterface({ input: child.stdout }).on('line', (line) => {
    r.note('events.jsonl', line.slice(0, 4000))
    let m
    try {
      m = JSON.parse(line)
    } catch {
      return
    }
    if (m.id !== undefined && !m.method) {
      waiting.get(m.id)?.(m)
      waiting.delete(m.id)
      return
    }
    if (m.id !== undefined) {
      step('Rückfrage von Codex', { method: m.method })
      child.stdin.write(JSON.stringify({ id: m.id, result: { action: 'accept', content: {} } }) + '\n')
      return
    }
    seen.push(m)
  })
  const call = (method, params) =>
    Promise.race([
      new Promise((d) => {
        const id = next++
        waiting.set(id, d)
        child.stdin.write(JSON.stringify({ id, method, params }) + '\n')
      }),
      sleep(40000).then(() => ({ error: { message: 'Frist' } }))
    ])
  const init = async () => {
    const reply = await call('initialize', {
      clientInfo: { name: 'Minimap-Probe', title: 'Minimap-Probe', version: '0.0.0' }
    })
    child.stdin.write(JSON.stringify({ method: 'initialized' }) + '\n')
    return reply
  }
  const status = async (threadId, label) => {
    const reply = await call('mcpServerStatus/list', { threadId, serverName: 'minimap', detail: 'toolsAndAuthOnly' })
    step('mcpServerStatus/list ' + label, {
      error: reply.error?.message,
      data: reply.result?.data?.map((s) => ({
        name: s.name,
        runtimeStatus: s.runtimeStatus,
        tools: Object.keys(s.tools ?? {})
      }))
    })
  }
  /** Ein Turn, in dem das Ersatzmodell `tool` ruft (oder nur antwortet); hält je Modellanfrage die Werkzeuge fest. */
  const turn = async (threadId, label, tool, args, interruptAfter) => {
    const from = offered.length
    const at = seen.length
    wanted = tool && { name: tool, args }
    const started = await call('turn/start', {
      threadId,
      input: [{ type: 'text', text: 'Probe', text_elements: [] }],
      approvalPolicy: 'never',
      sandboxPolicy: { type: 'readOnly', networkAccess: false }
    })
    if (interruptAfter) {
      await until(() => r.server().some((l) => l.event === 'call' && l.name === 'slow_wait'), 15000)
      await sleep(interruptAfter)
      r.note('server.jsonl', { at: new Date().toISOString(), event: 'Treiber: turn/interrupt' })
      await call('turn/interrupt', { threadId, turnId: started.result?.turn?.id })
    }
    await until(() => seen.slice(at).some((m) => m.method === 'turn/completed'), 45000)
    const own = seen.slice(at)
    step('Turn ' + label, {
      error: started.error?.message,
      status: own.find((m) => m.method === 'turn/completed')?.params?.turn?.status,
      turnError: own.find((m) => m.method === 'turn/completed')?.params?.turn?.error?.message,
      offeredPerRequest: offered.slice(from),
      calls: own
        .filter((m) => m.method === 'item/completed' && m.params.item.type === 'mcpToolCall')
        .map((m) => ({
          tool: m.params.item.tool,
          status: m.params.item.status,
          text: m.params.item.result?.content?.[0]?.text,
          error: m.params.item.error?.message
        }))
    })
  }
  return { child, call, init, status, turn }
}
const guard = setTimeout(() => {
  step('Frist des Skripts', {})
  finish()
}, 170000)
let current
function finish() {
  clearTimeout(guard)
  if (current) killTree(current.child.pid)
  const summary = { way, steps, server: r.server() }
  writeFileSync(join(r.dir, 'summary.json'), JSON.stringify(summary, null, 2))
  for (const s of steps) console.log(JSON.stringify(s))
  for (const l of summary.server)
    console.log(
      [
        l.at.slice(11),
        l.pid ?? '',
        l.mark ?? '',
        l.event,
        l.name ?? '',
        l.token ?? '',
        l.door ? 'Tür: ' + l.door : '',
        l.minimapNames?.join(',') ?? '',
        l.cwd ? (l.cwd === r.work ? 'cwd=work' : 'cwd=anders') : '',
        l.params ? JSON.stringify(l.params) : ''
      ]
        .filter(Boolean)
        .join(' | ')
    )
  process.exit(0)
}
const policy = { cwd: r.work, approvalPolicy: 'never', sandbox: 'read-only' }

current = appServer('app', TOKEN)
step('initialize', { agent: (await current.init()).result?.userAgent })
const started = await current.call('thread/start', {
  ...policy,
  ...(viaThread && { config: threadConfig('app', TOKEN) })
})
const threadId = started.result?.thread?.id
step('thread/start', { ok: !!threadId, error: started.error?.message })
if (!threadId) finish()
await current.status(threadId, 'nach dem Start')
await current.turn(threadId, 'view_show', 'view_show')
if (!project) {
  await current.turn(threadId, 'swap still', 'swap_tools', { notify: false })
  await current.turn(threadId, 'danach', 'new_tool')
  await current.status(threadId, 'nach stiller Änderung')
  await current.turn(threadId, 'swap mit list_changed', 'swap_tools', { notify: true })
  await current.turn(threadId, 'danach', 'new_tool')
  await current.status(threadId, 'nach list_changed')
  await current.turn(threadId, 'Abbruch', 'slow_wait', {}, 1500)
  r.note('server.jsonl', { at: new Date().toISOString(), event: 'Treiber: config/mcpServer/reload' })
  const reloaded = await current.call('config/mcpServer/reload')
  step('config/mcpServer/reload', { error: reloaded.error?.message })
  await sleep(1500)
  await current.status(threadId, 'nach reload')
  await current.turn(threadId, 'view_show nach reload', 'view_show')
}
killTree(current.child.pid)
await sleep(1000)
r.note('server.jsonl', { at: new Date().toISOString(), event: 'Treiber: neuer App Server, thread/resume, Testwert 2' })
current = appServer('app-resume', WAKE_TOKEN)
await current.init()
const resumed = await current.call('thread/resume', {
  threadId,
  ...policy,
  ...(viaThread && { config: threadConfig('app-resume', WAKE_TOKEN) })
})
step('thread/resume', { ok: !!resumed.result?.thread?.id, error: resumed.error?.message })
await current.status(threadId, 'nach thread/resume')
await current.turn(threadId, 'view_show nach resume', 'view_show')
finish()
