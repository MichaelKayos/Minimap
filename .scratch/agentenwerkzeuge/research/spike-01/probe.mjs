// Spike agentenwerkzeuge/01: spricht MCP (JSON-RPC je Zeile) über stdio mit
// server.mjs, während dieses Skript als Hauptprozess das Gateway hält.
// Aufruf: node probe.mjs   → Exit 0, wenn alle Fälle wie erwartet ausgehen.
import { spawn } from 'node:child_process'
import { mkdirSync, rmSync, writeFileSync, appendFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { makeEnvironment } from './fixture.mjs'
import { startGateway } from './gateway.mjs'

const here = dirname(fileURLToPath(import.meta.url))
const evidence = join(here, 'evidence')
mkdirSync(evidence, { recursive: true })
const logFile = join(evidence, 'gateway-probe.log')
const transcript = join(evidence, 'probe-transcript.jsonl')
writeFileSync(logFile, '')
writeFileSync(transcript, '')

const root = makeEnvironment()
const gateway = await startGateway({ root, toolsFolder: join(here, 'tools'), logFile })

/** Startet server.mjs mit Pipe und Token in der Umgebung und gibt eine Funktion für Anfragen zurück. */
function client(label, token) {
  const child = spawn(process.execPath, [join(here, 'server.mjs')], {
    cwd: root,
    env: { ...process.env, MINIMAP_SPIKE_PIPE: gateway.address, MINIMAP_SPIKE_TOKEN: token },
    stdio: ['pipe', 'pipe', 'inherit']
  })
  const waiting = new Map()
  let buffer = ''
  let next = 1
  child.stdout.setEncoding('utf8')
  child.stdout.on('data', (chunk) => {
    buffer += chunk
    for (let at = buffer.indexOf('\n'); at >= 0; at = buffer.indexOf('\n')) {
      const message = JSON.parse(buffer.slice(0, at))
      buffer = buffer.slice(at + 1)
      appendFileSync(transcript, JSON.stringify({ caller: label, dir: 'in', message }) + '\n')
      waiting.get(message.id)?.(message)
    }
  })
  const request = (method, params) => {
    const message = { jsonrpc: '2.0', id: next++, method, params }
    appendFileSync(transcript, JSON.stringify({ caller: label, dir: 'out', message }) + '\n')
    child.stdin.write(JSON.stringify(message) + '\n')
    return new Promise((done) => waiting.set(message.id, done))
  }
  const notify = (method) => child.stdin.write(JSON.stringify({ jsonrpc: '2.0', method }) + '\n')
  const close = () => new Promise((done) => child.once('exit', done).stdin.end())
  return { request, notify, close }
}

const outcome = (reply) => {
  const text = reply.result?.content?.[0]?.text ?? ''
  return reply.result?.isError ? text : `allowed: ${text.replaceAll('\n', ' ')}`
}

const rows = []
let failed = 0
function expect(label, got, want) {
  const ok = want instanceof RegExp ? want.test(got) : got === want
  if (!ok) failed++
  rows.push(`${ok ? 'ok  ' : 'FAIL'} ${label.padEnd(58)} → ${got.slice(0, 70)}`)
}

async function session(label, rights, cases, check) {
  const token = gateway.mint(label, rights)
  const mcp = client(label, token)
  const init = await mcp.request('initialize', {
    protocolVersion: '2025-06-18',
    capabilities: {},
    clientInfo: { name: 'spike-probe', version: '0' }
  })
  mcp.notify('notifications/initialized')
  expect(`${label}: initialize`, init.result?.serverInfo?.name ?? 'none', 'minimap-spike-tools')
  const list = await mcp.request('tools/list', {})
  check?.(list.result.tools.map((tool) => tool.name).join(',') || '(leer)')
  for (const [name, input, want] of cases) {
    const reply = await mcp.request('tools/call', { name, arguments: input })
    expect(`${label}: ${name} ${JSON.stringify(input)}`, outcome(reply), want)
  }
  await mcp.close()
  return token
}

const TOOL = 'read_scratch_file'
// A: Aufrufer enger als das Werkzeug (Werkzeug read:.scratch, Aufrufer read:.scratch/agentenwerkzeuge).
const tokenA = await session(
  'A read:.scratch/agentenwerkzeuge',
  ['read:.scratch/agentenwerkzeuge'],
  [
    [TOOL, { path: '.scratch/agentenwerkzeuge/notiz.md' }, /^allowed: .*ROTKEHLCHEN/],
    [TOOL, { path: '.scratch/agent-harness/geheim.md' }, 'refused: caller-lacks-right'],
    [TOOL, { path: '.scratch/../package.json' }, 'refused: tool-lacks-right'],
    [TOOL, { path: '.scratch-x/a.md' }, 'refused: tool-lacks-right'],
    [TOOL, { path: '../../etc/hosts' }, 'refused: path-outside-environment'],
    [TOOL, { path: process.platform === 'win32' ? 'C:/Windows/win.ini' : '/etc/hosts' }, 'refused: path-outside-environment'],
    [TOOL, { path: 1 }, 'refused: input-invalid'],
    [TOOL, { path: '.scratch/agentenwerkzeuge/fehlt.md' }, 'refused: not-found'],
    ['write_anything', { path: '.scratch/x.md' }, 'refused: tool-unknown']
  ],
  (names) => expect('A: tools/list', names, TOOL)
)
// B: Aufrufer weiter als das Werkzeug (darf das ganze Projekt lesen und schreiben).
await session(
  'B read:,write: (ganzes Projekt)',
  ['read:', 'write:'],
  [
    [TOOL, { path: 'docs/b.md' }, 'refused: tool-lacks-right'],
    [TOOL, { path: '.scratch/agent-harness/geheim.md' }, /^allowed: .*ZAUNKOENIG/]
  ],
  (names) => expect('B: tools/list', names, TOOL)
)
// C: Aufrufer ohne Leserecht: Schnittmenge leer, das Werkzeug erscheint nicht und wird abgelehnt.
await session(
  'C write:.scratch',
  ['write:.scratch'],
  [[TOOL, { path: '.scratch/agentenwerkzeuge/notiz.md' }, 'refused: caller-lacks-right']],
  (names) => expect('C: tools/list', names, '(leer)')
)
// D: ein schon eingelöstes Token gilt nicht zweimal.
{
  const mcp = client('D Token von A erneut', tokenA)
  await mcp.request('initialize', { protocolVersion: '2025-06-18', capabilities: {}, clientInfo: { name: 'p', version: '0' } })
  const reply = await mcp.request('tools/call', { name: TOOL, arguments: { path: '.scratch/agentenwerkzeuge/notiz.md' } })
  expect('D: Token von A ein zweites Mal', outcome(reply), 'refused: token-invalid')
  await mcp.close()
}

gateway.dispose()
rmSync(root, { recursive: true, force: true })
console.log(rows.join('\n'))
console.log(`\n${rows.length - failed}/${rows.length} wie erwartet · Protokoll: ${logFile}`)
process.exit(failed ? 1 : 0)
