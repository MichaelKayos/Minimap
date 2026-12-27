// Spike agentenwerkzeuge/01: der eine echte Lauf. Startet das Gateway, schreibt
// eine Datei für `--mcp-config` in einen eigenen Temp-Ordner und ruft `claude -p`
// zweimal mit Haiku auf: (1) mit den Argumenten der --bg-Turns
// (claude-provider/turns.ts), (2) mit dem Argumentsatz nativer Sessions
// (claude-native/request.ts, ohne Steuerprotokoll). Danach `codex mcp list` mit
// Server nur über `-c` (kein Modellaufruf). Vorher und nachher: Hashes der
// Konfiguration von Claude Code und Codex; nichts davon wird geschrieben.
// Aufruf: node real-check.mjs  (braucht `claude` und optional `codex` im PATH)
import { spawn } from 'node:child_process'
import { createHash } from 'node:crypto'
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs'
import { homedir, tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { makeEnvironment } from './fixture.mjs'
import { startGateway } from './gateway.mjs'

const here = dirname(fileURLToPath(import.meta.url))
const evidence = join(here, 'evidence')
mkdirSync(evidence, { recursive: true })
const logFile = join(evidence, 'gateway-claude.log')
writeFileSync(logFile, '')
const home = homedir()
const env = makeEnvironment('minimap-spike-claude-')
const repo = join(here, '..', '..', '..', '..')

const sha = (buffer) => createHash('sha256').update(buffer).digest('hex').slice(0, 16)
const fileState = (path) =>
  existsSync(path) ? { sha: sha(readFileSync(path)), size: statSync(path).size } : { missing: true }

/** Was in ~/.claude.json zu MCP und Rechten gehört, als Hash je Stelle; der Rest nur als Liste der Schlüssel. */
function claudeJsonView() {
  const path = join(home, '.claude.json')
  if (!existsSync(path)) return { missing: true }
  const data = JSON.parse(readFileSync(path, 'utf8'))
  const mcpKeys = ['mcpServers', 'enabledMcpjsonServers', 'disabledMcpjsonServers', 'allowedTools', 'mcpContextUris']
  const pick = (object) => sha(JSON.stringify(mcpKeys.map((key) => object?.[key] ?? null)))
  const projects = {}
  for (const [folder, entry] of Object.entries(data.projects ?? {})) projects[folder] = pick(entry)
  const values = Object.fromEntries(Object.entries(data).map(([key, value]) => [key, sha(JSON.stringify(value))]))
  return { file: fileState(path), topKeys: Object.keys(data).sort(), values, topMcp: pick(data), projects }
}

/** Neue Ordner unter ~/.claude/projects (Transkripte), nur ihre Anzahl und ob einer vom Spike stammt. */
function transcriptFolders() {
  const folder = join(home, '.claude', 'projects')
  return existsSync(folder) ? readdirSync(folder) : []
}

function folderState(folder) {
  const out = {}
  for (const name of ['.mcp.json', '.claude', '.codex']) {
    const path = join(folder, name)
    if (!existsSync(path)) out[name] = 'missing'
    else if (statSync(path).isDirectory()) {
      const entries = readdirSync(path, { recursive: true }).sort()
      out[name] = `Ordner, ${entries.length} Einträge, Liste ${sha(entries.join(','))}`
    }
    else out[name] = fileState(path).sha
  }
  return out
}

function snapshot() {
  return {
    'claude settings.json': fileState(join(home, '.claude', 'settings.json')),
    'claude settings.local.json': fileState(join(home, '.claude', 'settings.local.json')),
    'claude.json (MCP-Teile)': claudeJsonView(),
    'codex config.toml': fileState(join(home, '.codex', 'config.toml')),
    'claude projects (Ordner)': transcriptFolders(),
    'Umgebung (Temp)': folderState(env),
    'Repo-Worktree': folderState(repo)
  }
}

function compare(before, after) {
  const lines = []
  for (const key of Object.keys(before)) {
    const a = before[key]
    const b = after[key]
    if (key === 'claude.json (MCP-Teile)' && !a.missing) {
      const added = Object.keys(b.projects).filter((folder) => !(folder in a.projects))
      const changed = Object.keys(a.projects).filter((folder) => folder in b.projects && a.projects[folder] !== b.projects[folder])
      const envAdded = added.filter((folder) => folder.toLowerCase().includes('minimap-spike-claude-'))
      const changedTop = Object.keys(b.values).filter((k) => a.values[k] !== b.values[k])
      lines.push(
        `claude.json ganze Datei: ${a.file.sha === b.file.sha ? 'gleich' : 'geändert'} (${a.file.sha}/${a.file.size} B → ${b.file.sha}/${b.file.size} B); ` +
          `geänderte oberste Schlüssel: ${changedTop.join(',') || 'keine'}`
      )
      lines.push(
        `${key}: oberste MCP-Felder ${a.topMcp === b.topMcp ? 'gleich' : 'GEÄNDERT'}; ` +
          `Projekteinträge mit geänderten MCP-Feldern: ${changed.length}; neue Projekteinträge: ${added.length}` +
          (envAdded.length ? ` (davon ${envAdded.length} für die Temp-Umgebung, MCP-Felder ${envAdded.map((f) => b.projects[f]).join(',')})` : '') +
          `; neue oberste Schlüssel: ${b.topKeys.filter((k) => !a.topKeys.includes(k)).join(',') || 'keine'}`
      )
    } else if (key === 'claude projects (Ordner)') {
      const added = b.filter((name) => !a.includes(name))
      lines.push(`${key}: ${a.length} → ${b.length}, neu: ${added.length}, davon vom Spike: ${added.filter((n) => /minimap-spike/i.test(n)).length}`)
    } else lines.push(`${key}: ${JSON.stringify(a) === JSON.stringify(b) ? 'gleich' : 'GEÄNDERT ' + JSON.stringify({ a, b })}`)
  }
  return lines
}

/** Die Werte selbst, ohne Projektordner: Hash, Größe oder „fehlt“ je Datei. */
function plain(snap) {
  const out = {}
  for (const [key, value] of Object.entries(snap)) {
    if (key === 'claude.json (MCP-Teile)') out[key] = { file: value.file, topMcp: value.topMcp, projectCount: Object.keys(value.projects ?? {}).length }
    else if (key === 'claude projects (Ordner)') out[key] = { count: value.length }
    else out[key] = value
  }
  return out
}

function run(command, args, cwd, timeoutMs = 240000) {
  return new Promise((done) => {
    const child = spawn(command, args, { cwd, stdio: ['ignore', 'pipe', 'pipe'], shell: false })
    let out = ''
    let err = ''
    const timer = setTimeout(() => child.kill(), timeoutMs)
    child.stdout.on('data', (chunk) => (out += chunk))
    child.stderr.on('data', (chunk) => (err += chunk))
    child.on('error', (error) => {
      clearTimeout(timer)
      done({ code: -1, out, err: String(error) })
    })
    child.on('exit', (code) => {
      clearTimeout(timer)
      done({ code, out, err })
    })
  })
}

/** Aus stream-json nur, was die Frage beantwortet: MCP beim init, Werkzeugaufrufe, Ergebnisse, Schluss. */
function summarize(stdout) {
  const summary = { init: undefined, calls: [], results: [], final: undefined }
  for (const line of stdout.split('\n')) {
    let event
    try {
      event = JSON.parse(line)
    } catch {
      continue
    }
    if (event.type === 'system' && event.subtype === 'init')
      summary.init = {
        mcp_servers: event.mcp_servers,
        mcpTools: (event.tools ?? []).filter((name) => name.startsWith('mcp__')),
        builtinTools: (event.tools ?? []).filter((name) => !name.startsWith('mcp__')).length,
        permissionMode: event.permissionMode
      }
    for (const block of event.message?.content ?? []) {
      if (block.type === 'tool_use') summary.calls.push({ name: block.name, input: block.input })
      if (block.type === 'tool_result')
        summary.results.push({
          is_error: block.is_error ?? false,
          text: (Array.isArray(block.content) ? block.content.map((part) => part.text).join('') : String(block.content)).slice(0, 160)
        })
    }
    if (event.type === 'result') summary.final = { subtype: event.subtype, text: String(event.result ?? '').slice(0, 400) }
  }
  return summary
}

const TOOL = 'mcp__spike__read_scratch_file'
const prompt =
  `Use the tool ${TOOL} exactly twice and no other tool: first with path ".scratch/agentenwerkzeuge/notiz.md", ` +
  `then with path ".scratch/agent-harness/geheim.md". Then answer with one line per call: the path and the exact tool result text.`
const callerRights = ['read:.scratch/agentenwerkzeuge']

const gateway = await startGateway({ root: env, toolsFolder: join(here, 'tools'), logFile })
const configFolder = mkdtempSync(join(tmpdir(), 'minimap-spike-config-'))
function writeConfig(label) {
  const token = gateway.mint(label, callerRights)
  const path = join(configFolder, `${label}.json`)
  const server = {
    command: process.execPath,
    args: [join(here, 'server.mjs')],
    env: { MINIMAP_SPIKE_PIPE: gateway.address, MINIMAP_SPIKE_TOKEN: token }
  }
  writeFileSync(path, JSON.stringify({ mcpServers: { spike: server } }), { mode: 0o600 })
  return path
}

const before = snapshot()
const report = { callerRights, runs: {} }

// (1) wie ein --bg-Turn: --mcp-config, --strict-mcp-config, --allowedTools (turns.ts mcpArgs).
{
  const config = writeConfig('bg')
  const args = ['-p', prompt, '--model', 'haiku', '--output-format', 'stream-json', '--verbose', '--no-session-persistence',
    '--permission-mode', 'dontAsk', '--max-turns', '4',
    '--mcp-config', config, '--strict-mcp-config', '--allowedTools', TOOL]
  const result = await run('claude', args, env)
  report.runs.bg = { args: args.map((a) => (a === prompt ? '<prompt>' : a === config ? '<config>' : a)), exit: result.code, stderr: result.err.slice(0, 400), ...summarize(result.out) }
}

// (2) Argumentsatz nativer Sessions (request.ts printArgs, read-only), MCP-Server statt `{ mcpServers: {} }`,
// Freigabe des Werkzeugs über --settings statt --allowedTools; ohne --input-format stream-json und Steuerprotokoll.
// (2a) genau so, mit --safe-mode; (2b) ohne --safe-mode (bisect-native.mjs: --safe-mode lädt kein --mcp-config).
for (const safe of [true, false]) {
  const label = safe ? 'native' : 'native-ohne-safe-mode'
  const config = writeConfig(label)
  const settings = {
    disableAllHooks: true,
    autoMemoryEnabled: false,
    permissions: { blockReadsOutsideWorkingDirectories: true, blockWritesOutsideWorkingDirectories: true, allow: [TOOL], deny: ['Bash', 'Edit', 'Write'] }
  }
  const args = [...(safe ? ['--safe-mode'] : []), '--setting-sources', '', '--restricted', '-p', prompt, '--verbose', '--output-format', 'stream-json',
    '--tools', 'Read,Glob,Grep', '--disallowedTools', 'Bash,Edit,Write', '--disable-slash-commands', '--permission-mode', 'default',
    '--strict-mcp-config', '--mcp-config', config, '--no-chrome', '--settings', JSON.stringify(settings),
    '--model', 'haiku', '--no-session-persistence', '--max-turns', '4']
  const result = await run('claude', args, env)
  report.runs[label] = { args: args.map((a) => (a === prompt ? '<prompt>' : a === config ? '<config>' : a.startsWith('{') ? '<settings>' : a)), exit: result.code, stderr: result.err.slice(0, 400), ...summarize(result.out) }
}

// (3) Codex: ein MCP-Server nur über -c, ohne Modellaufruf und ohne `codex mcp add`.
{
  const args = ['mcp', 'list', '-c', `mcp_servers.spike.command=${JSON.stringify(process.execPath.replaceAll('\\', '/'))}`,
    '-c', `mcp_servers.spike.args=[${JSON.stringify(join(here, 'server.mjs').replaceAll('\\', '/'))}]`]
  // Unter Windows ist `codex` ein npm-Shim; Node startet sein Skript direkt, ohne cmd.exe und dessen Quoting.
  const shim = join(process.env.APPDATA ?? '', 'npm', 'node_modules', '@openai', 'codex', 'bin', 'codex.js')
  const direct = process.platform === 'win32' && existsSync(shim)
  const result = await run(direct ? process.execPath : 'codex', direct ? [shim, ...args] : args, env, 60000)
  // Nur die Zeile des eigenen Servers: Die anderen Zeilen gehören zu Servern des Nutzers und können Geheimnisse in Env tragen.
  const row = result.out.split('\n').find((line) => /^spike\s/.test(line))
  report.runs.codexList = { exit: result.code, spikeRow: row?.replaceAll(home.replaceAll('\\', '/'), '~').replace(/\s+/g, ' ').trim() ?? null, stderr: result.err.slice(0, 300) }
}

const after = snapshot()
report.config = compare(before, after)
report.snapshots = { before: plain(before), after: plain(after), CLAUDE_CONFIG_DIR: process.env.CLAUDE_CONFIG_DIR ?? 'nicht gesetzt' }
gateway.dispose()
rmSync(configFolder, { recursive: true, force: true })
rmSync(env, { recursive: true, force: true })
writeFileSync(join(evidence, 'real-check.json'), JSON.stringify(report, null, 2).replaceAll(JSON.stringify(env).slice(1, -1), '<env>'))
console.log(JSON.stringify(report, null, 2).replaceAll(JSON.stringify(env).slice(1, -1), '<env>'))
