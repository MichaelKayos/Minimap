// Datei für --mcp-config ohne --strict-mcp-config, gemessen mit `claude -p` (statt `--bg`, siehe ergebnis.md):
// Erweiterung von ${VAR:-} in der Datei und der gleiche Name in .mcp.json des Projekts.
// Aufruf: SPIKE_DIR=… node claude-datei.mjs <label> [--datei] [--projekt] [--freigabe]
// Von Servern, die nicht zur Messung gehören, hält das Skript nur die Anzahl fest.
import { spawnSync } from 'node:child_process'
import { writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { TOKEN, cleanEnv, entry, run } from './common.mjs'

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
if (has('--projekt'))
  writeFileSync(
    join(r.work, '.mcp.json'),
    JSON.stringify({ mcpServers: { minimap: entry(r.serverLog, 'projekt') } }, null, 2)
  )
const args = [
  '-p',
  '--verbose',
  '--output-format',
  'stream-json',
  '--no-session-persistence',
  '--setting-sources',
  'project',
  '--model=haiku',
  '--allowedTools',
  'mcp__minimap__*',
  '--settings',
  JSON.stringify({ disableAllHooks: true, ...(has('--freigabe') && { enableAllProjectMcpServers: true }) }),
  ...(has('--datei') ? ['--mcp-config=' + file] : [])
]
const out = spawnSync('claude', args, {
  cwd: r.work,
  env: cleanEnv({ MINIMAP_AGENT_TOKEN: TOKEN, MINIMAP_AGENT_DOOR: 'probe-door' }),
  encoding: 'utf8',
  timeout: 90000,
  input:
    'Call the tool view_show of the MCP server minimap once, then answer only with its text. If there is no such tool, answer NONE.'
})
const lines = (out.stdout ?? '').split('\n').flatMap((l) => {
  try {
    return [JSON.parse(l)]
  } catch {
    return []
  }
})
const init = lines.find((l) => l.subtype === 'init')
const ours = (init?.mcp_servers ?? []).filter((s) => ['minimap', 'probe-inherit'].includes(s.name))
const summary = {
  label,
  options,
  code: out.status,
  version: init?.claude_code_version,
  servers: ours,
  otherServers: (init?.mcp_servers?.length ?? 0) - ours.length,
  minimapTools: (init?.tools ?? []).filter((t) => t.startsWith('mcp__minimap__')),
  result: String(lines.find((l) => l.type === 'result')?.result ?? '').slice(0, 200),
  stderr: (out.stderr ?? '').slice(0, 600),
  server: r.server()
}
writeFileSync(join(r.dir, 'summary.json'), JSON.stringify(summary, null, 2))
const { server, ...rest } = summary
console.log(
  JSON.stringify(rest),
  '\n' +
    server
      .filter((l) => ['start', 'call'].includes(l.event))
      .map((l) => [l.at.slice(11), l.mark, l.event, l.name ?? '', l.token ?? '', l.door ?? ''].join(' | '))
      .join('\n')
)
