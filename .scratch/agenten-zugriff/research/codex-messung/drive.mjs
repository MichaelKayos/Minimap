// Treibt `codex app-server` wie Minimap (agenten-zugriff/11) und misst: env_vars, Rückfragen, Bild, Token.
// Aufruf: node drive.mjs <approvalPolicy> <label> [extra -c key=json ...]
// PROBE_PROMPT=navigate ruft nur probe_navigate (agenten-zugriff/10); PROBE_MODEL wählt das Modell. Der Thread ist flüchtig.
import { spawn } from 'node:child_process'
import { createInterface } from 'node:readline'
import { mkdirSync, writeFileSync, appendFileSync, readFileSync, existsSync } from 'node:fs'
import { join, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'

const here = dirname(fileURLToPath(import.meta.url))
const [policy = 'never', label = policy, ...extra] = process.argv.slice(2)
const out = join(here, 'runs', label)
mkdirSync(out, { recursive: true })
const probeLog = join(out, 'probe.log')
writeFileSync(probeLog, '')
const events = join(out, 'events.jsonl')
writeFileSync(events, '')
const cwd = join(here, 'work')
mkdirSync(cwd, { recursive: true })

const config = {
  'mcp_servers.minimap.command': process.execPath,
  // PROBE_LOG absichtlich nicht in env_vars: der Server bekommt den Pfad über die Argumente.
  'mcp_servers.minimap.args': [join(here, 'server.mjs'), probeLog, process.env.PROBE_SIZE ?? '64x64'],
  'mcp_servers.minimap.env_vars': ['MINIMAP_AGENT_TOKEN', 'MINIMAP_AGENT_DOOR']
}
const args = ['app-server', '--listen', 'stdio://']
for (const [k, val] of Object.entries(config)) args.push('-c', k + '=' + JSON.stringify(val))
for (const e of extra) args.push('-c', e)

const env = { ...process.env, MINIMAP_AGENT_TOKEN: 'mma_' + 'x'.repeat(40), MINIMAP_AGENT_DOOR: 'probe-door' }
// Pfad zu codex.js des global installierten Pakets @openai/codex, z. B. über CODEX_JS
const codexJs = process.env.CODEX_JS ?? 'codex.js'
const child = spawn(process.execPath, [codexJs, ...args], { env, cwd, stdio: ['pipe', 'pipe', 'pipe'] })
child.stderr.on('data', (d) => appendFileSync(join(out, 'stderr.log'), d))

let next = 1
const waiting = new Map()
const call = (method, params) => new Promise((resolve) => { const id = next++; waiting.set(id, resolve); child.stdin.write(JSON.stringify({ id, method, params }) + '\n') })
const notify = (method, params) => child.stdin.write(JSON.stringify({ method, ...(params && { params }) }) + '\n')
const summary = { policy, label, extra, serverRequests: [], mcpCalls: [], tokenUsage: [], final: '' }
let done
const finished = new Promise((r) => (done = r))

createInterface({ input: child.stdout }).on('line', (line) => {
  let msg
  try { msg = JSON.parse(line) } catch { return }
  appendFileSync(events, line.length > 4000 ? line.slice(0, 4000) + '…\n' : line + '\n')
  if (msg.id !== undefined && waiting.has(msg.id) && !msg.method) { waiting.get(msg.id)(msg); waiting.delete(msg.id); return }
  if (msg.id !== undefined && msg.method) {
    // Anfrage des Servers an den Client (Freigabe, Elicitation …): festhalten und annehmen.
    summary.serverRequests.push({ method: msg.method, params: JSON.stringify(msg.params).slice(0, 600) })
    const result = msg.method.includes('elicitation') ? { action: 'accept', content: {} } : { decision: 'accept' }
    child.stdin.write(JSON.stringify({ id: msg.id, result }) + '\n')
    return
  }
  const p = msg.params ?? {}
  if (msg.method === 'item/completed' && p.item?.type === 'mcpToolCall') {
    const it = p.item
    summary.mcpCalls.push({ server: it.server, tool: it.tool, status: it.status, error: it.error ?? null, resultKinds: (it.result?.content ?? []).map((c) => c.type), text: (it.result?.content ?? []).filter((c) => c.type === 'text').map((c) => c.text) })
  }
  if (msg.method === 'item/completed' && p.item?.type === 'agentMessage') summary.final = p.item.text
  if (msg.method === 'thread/tokenUsage/updated') summary.tokenUsage.push(p.tokenUsage?.last ?? p)
  if (msg.method === 'mcpServer/startupStatus/updated' || msg.method?.startsWith('mcpServer')) summary.mcp = (summary.mcp ?? []).concat(JSON.stringify(p).slice(0, 300))
  if (msg.method === 'turn/completed') { summary.turn = { status: p.turn?.status, error: p.turn?.error ?? null }; done() }
})

const timer = setTimeout(() => { summary.timeout = true; done() }, 240000)
const init = await call('initialize', { clientInfo: { name: 'Minimap-Probe', title: 'Minimap-Probe', version: '0.0.0' } })
if (init.error) { console.log('init error', JSON.stringify(init.error)); process.exit(1) }
notify('initialized')
const thread = await call('thread/start', { cwd, approvalPolicy: policy, sandbox: 'read-only', ephemeral: true, ...(process.env.PROBE_MODEL && { model: process.env.PROBE_MODEL }) })
if (thread.error) { console.log('thread error', JSON.stringify(thread.error)); child.kill(); process.exit(1) }
const threadId = thread.result.thread.id
const navigate = 'Call the tool probe_navigate of the MCP server "minimap" exactly once. Then answer with one word: ok or failed.'
const text = process.env.PROBE_PROMPT === 'navigate' ? navigate : 'Use the MCP server "minimap": call the tool probe_read once, then call probe_write once. Then tell me in one sentence which two colors the picture from probe_read shows and where, and repeat verbatim the text each tool returned.'
const turn = await call('turn/start', { threadId, input: [{ type: 'text', text, text_elements: [] }], approvalPolicy: policy, sandboxPolicy: { type: 'readOnly', networkAccess: false } })
if (turn.error) { summary.turnError = turn.error; done() }
await finished
clearTimeout(timer)
summary.probeLog = existsSync(probeLog) ? readFileSync(probeLog, 'utf8').split('\n').filter(Boolean).map((l) => l.slice(25)) : []
writeFileSync(join(out, 'summary.json'), JSON.stringify(summary, null, 2))
console.log(JSON.stringify(summary, null, 2))
child.kill()
process.exit(0)
