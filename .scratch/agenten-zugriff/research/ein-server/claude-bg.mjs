// Terminal-Weg: `claude --bg` mit eigener Datei für --mcp-config je Session (ohne --strict-mcp-config, wie Pro-Modus).
// Aufruf: SPIKE_DIR=… node claude-bg.mjs <label> [--projekt] [--nur-projekt] [--ohne-wecken]
// Die Datei nennt zwei Server: `minimap` mit ${VAR:-} in env und `probe-inherit` ohne env. Mit --projekt liegt im
// Arbeitsordner eine .mcp.json, die `minimap` mit der Marke `projekt` nennt (freigegeben nur für diesen Start über
// --settings, nichts in den Einstellungen des Nutzers). Das Wecken bekommt einen anderen Testwert in der Umgebung.
// Beendet und entfernt am Ende nur die Session, deren Kennung der eigene Start nannte.
import { spawnSync } from 'node:child_process'
import { writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { TOKEN, WAKE_TOKEN, cleanEnv, entry, run, sleep, until } from './common.mjs'

const [label, ...options] = process.argv.slice(2)
const has = (name) => options.includes(name)
const r = run(label)
const VARS = { MINIMAP_AGENT_TOKEN: '${MINIMAP_AGENT_TOKEN:-}', MINIMAP_AGENT_DOOR: '${MINIMAP_AGENT_DOOR:-}' }
const file = join(r.dir, 'session-1.json')
writeFileSync(
  file,
  JSON.stringify(
    { mcpServers: { minimap: entry(r.serverLog, 'app', VARS), 'probe-inherit': entry(r.serverLog, 'app-ohne-env') } },
    null,
    2
  )
)
if (has('--projekt') || has('--nur-projekt'))
  writeFileSync(
    join(r.work, '.mcp.json'),
    JSON.stringify({ mcpServers: { minimap: entry(r.serverLog, 'projekt') } }, null, 2)
  )

const claude = (args, extra = {}) => {
  const out = spawnSync('claude', args, {
    cwd: r.work,
    env: cleanEnv(extra),
    encoding: 'utf8',
    timeout: 60000,
    input: ''
  })
  const seen = {
    args: args.map((a) => (a.length > 160 ? a.slice(0, 160) + '…' : a)),
    code: out.status,
    stdout: (out.stdout ?? '').slice(0, 1500),
    stderr: (out.stderr ?? '').slice(0, 1500)
  }
  r.note('cli.jsonl', seen)
  return seen
}
const calls = () => r.server().filter((l) => l.event === 'call' && l.name === 'view_show').length
const prompt = 'Call the tool view_show of the MCP server minimap once, then answer only with its text.'
const summary = { label, options }
const start = claude(
  [
    '--bg',
    '--model=haiku',
    '--name=spike23-' + label,
    '--allowedTools',
    'mcp__minimap__*',
    ...(has('--projekt') || has('--nur-projekt') ? ['--settings', '{"enableAllProjectMcpServers":true}'] : []),
    ...(has('--nur-projekt') ? [] : ['--mcp-config=' + file]),
    '--',
    prompt
  ],
  { MINIMAP_AGENT_TOKEN: TOKEN, MINIMAP_AGENT_DOOR: 'probe-door' }
)
summary.start = start
const id = /backgrounded\W+([0-9a-f]{8})/.exec(start.stdout.replace(/\u001b\[[0-9;]*m/g, ''))?.[1]
summary.id = id
/** Nur die eigene Session aus der Liste; die übrigen gehören dem Nutzer und werden nicht festgehalten. */
function own() {
  const out = spawnSync('claude', ['agents', '--json', '--all'], {
    env: cleanEnv(),
    encoding: 'utf8',
    timeout: 30000,
    input: ''
  })
  try {
    return JSON.parse(out.stdout).find((s) => JSON.stringify(s).includes(id))
  } catch {
    return undefined
  }
}
if (id) {
  try {
    summary.firstCall = await until(() => calls() >= 1, 45000)
    await sleep(3000)
    const mine = own()
    summary.session = mine && {
      sessionId: mine.sessionId,
      status: mine.status ?? mine.state,
      waitingFor: mine.waitingFor
    }
    if (!has('--ohne-wecken') && mine?.sessionId) {
      summary.stopped = claude(['stop', id])
      await sleep(2000)
      r.note('server.jsonl', { at: new Date().toISOString(), event: 'Treiber: wecken mit Testwert 2' })
      summary.wake = claude(['--bg', '--resume', mine.sessionId, '--', prompt], {
        MINIMAP_AGENT_TOKEN: WAKE_TOKEN,
        MINIMAP_AGENT_DOOR: 'probe-door'
      })
      summary.secondCall = await until(() => calls() >= 2, 45000)
      await sleep(2000)
    }
    if (!summary.firstCall) summary.logs = claude(['logs', id]).stdout
  } finally {
    summary.end = [claude(['stop', id]), claude(['rm', id])].map(({ args, code, stdout, stderr }) => ({
      args,
      code,
      out: (stdout + stderr).trim()
    }))
  }
}
summary.server = r.server()
writeFileSync(join(r.dir, 'summary.json'), JSON.stringify(summary, null, 2))
console.log(JSON.stringify(summary, null, 1))
