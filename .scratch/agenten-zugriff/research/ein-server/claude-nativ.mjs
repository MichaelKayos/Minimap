// Claude nativ wie `claude.chat` (src/shared/cli-calls/claude.ts, fixtures/cli-aufrufe/claude-chat/): `claude -p` mit
// stream-json, --strict-mcp-config, leerer --mcp-config und `mcp_set_servers` als erster Zeile auf stdin.
// Aufruf: SPIKE_DIR=… node claude-nativ.mjs <label> [--safe-mode] [--env=keine|wert|variable] [--ohne-allow]
//         [--deny] [--interrupt] -- <prompt> [<prompt> …]   (je Prompt ein Turn im selben Prozess)
import { spawn } from 'node:child_process'
import { createInterface } from 'node:readline'
import { randomUUID } from 'node:crypto'
import { writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { TOKEN, cleanEnv, entry, killTree, run, sleep, until } from './common.mjs'

const argv = process.argv.slice(2)
const split = argv.indexOf('--')
const [label, ...options] = argv.slice(0, split)
const prompts = argv.slice(split + 1)
const has = (name) => options.includes(name)
const envMode = options.find((o) => o.startsWith('--env='))?.slice(6) ?? 'keine'
const envOf = {
  keine: undefined,
  wert: { MINIMAP_AGENT_TOKEN: TOKEN, MINIMAP_AGENT_DOOR: 'probe-door' },
  variable: { MINIMAP_AGENT_TOKEN: '${MINIMAP_AGENT_TOKEN:-}', MINIMAP_AGENT_DOOR: '${MINIMAP_AGENT_DOOR:-}' }
}
const r = run(label)
const sessionId = randomUUID()
const settings = {
  disableAllHooks: true,
  autoMemoryEnabled: false,
  permissions: {
    blockReadsOutsideWorkingDirectories: true,
    blockWritesOutsideWorkingDirectories: true,
    ask: [],
    allow: has('--ohne-allow') ? [] : ['mcp__minimap__*'],
    deny: ['Bash', 'Edit', 'Write']
  }
}
const args = [
  ...(has('--safe-mode') ? ['--safe-mode'] : []),
  '--setting-sources',
  '',
  '--restricted',
  '-p',
  '--verbose',
  '--input-format',
  'stream-json',
  '--output-format',
  'stream-json',
  '--tools',
  'Read,Glob,Grep',
  '--no-session-persistence',
  '--disallowedTools',
  'Bash,Edit,Write',
  '--disable-slash-commands',
  '--permission-prompt-tool',
  'stdio',
  '--permission-mode',
  'default',
  '--strict-mcp-config',
  '--mcp-config',
  '{"mcpServers":{}}',
  '--no-chrome',
  '--settings',
  JSON.stringify(settings),
  '--model',
  'haiku',
  '--session-id',
  sessionId
]
const child = spawn('claude', args, {
  cwd: r.work,
  env: cleanEnv({ MINIMAP_AGENT_TOKEN: TOKEN, MINIMAP_AGENT_DOOR: 'probe-door' }),
  stdio: ['pipe', 'pipe', 'pipe']
})
const summary = {
  label,
  safeMode: has('--safe-mode'),
  envMode,
  allow: !has('--ohne-allow'),
  tokenInArgs: args.some((a) => a.includes(TOKEN)),
  inits: [],
  replies: [],
  canUseTool: [],
  toolUses: [],
  results: [],
  turns: []
}
const user = (text) =>
  JSON.stringify({ type: 'user', message: { role: 'user', content: [{ type: 'text', text }] } }) + '\n'
const servers =
  JSON.stringify({
    type: 'control_request',
    request_id: 'minimap',
    request: { subtype: 'mcp_set_servers', servers: { minimap: entry(r.serverLog, 'app', envOf[envMode]) } }
  }) + '\n'
let next = 1
child.stderr.on('data', (d) => r.note('stderr.log', String(d)))
createInterface({ input: child.stdout }).on('line', (line) => {
  r.note('events.jsonl', line.slice(0, 6000))
  let m
  try {
    m = JSON.parse(line)
  } catch {
    return
  }
  if (m.type === 'system' && m.subtype === 'init')
    summary.inits.push({
      version: m.claude_code_version,
      model: m.model,
      mcp_servers: m.mcp_servers,
      tools: m.tools,
      permissionMode: m.permissionMode
    })
  if (m.type === 'control_response') summary.replies.push(m.response)
  if (m.type === 'control_request' && m.request?.subtype === 'can_use_tool') {
    summary.canUseTool.push({ tool: m.request.tool_name })
    const response = has('--deny')
      ? { behavior: 'deny', message: 'no' }
      : { behavior: 'allow', updatedInput: m.request.input ?? {} }
    child.stdin.write(
      JSON.stringify({
        type: 'control_response',
        response: { subtype: 'success', request_id: m.request_id, response }
      }) + '\n'
    )
  }
  for (const c of Array.isArray(m.message?.content) ? m.message.content : []) {
    if (c.type === 'tool_use') summary.toolUses.push({ turn: summary.turns.length + 1, name: c.name, input: c.input })
    if (c.type === 'tool_result')
      summary.results.push({
        turn: summary.turns.length + 1,
        error: c.is_error ?? false,
        text: JSON.stringify(c.content).slice(0, 200)
      })
  }
  if (m.type === 'result') {
    summary.turns.push({
      subtype: m.subtype,
      denials: m.permission_denials?.length ?? 0,
      text: String(m.result ?? '').slice(0, 300)
    })
    if (next < prompts.length) child.stdin.write(user(prompts[next++]))
    else child.stdin.end()
  }
})
child.stdin.write(servers + user(prompts[0]))
if (has('--interrupt')) {
  await until(() => r.server().some((l) => l.event === 'call' && l.name === 'slow_wait'), 60000)
  await sleep(2000)
  r.note('server.jsonl', { at: new Date().toISOString(), event: 'Treiber: interrupt gesendet' })
  child.stdin.write(
    JSON.stringify({ type: 'control_request', request_id: 'stop', request: { subtype: 'interrupt' } }) + '\n'
  )
}
const ended = await Promise.race([
  new Promise((d) => child.once('close', (code) => d({ code }))),
  sleep(110000).then(() => ({ timeout: true }))
])
if (ended.timeout) killTree(child.pid)
summary.ended = ended
summary.server = r.server()
writeFileSync(join(r.dir, 'summary.json'), JSON.stringify(summary, null, 2))
console.log(JSON.stringify(summary, null, 1))
process.exit(0)
