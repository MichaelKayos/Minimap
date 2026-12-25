// Was wirkt in einem Turn von Claude nativ ohne `--safe-mode` (agenten-zugriff/23, letztes Kriterium)?
// Aufruf: SPIKE_DIR=<leerer Ordner> node ohne-safe-mode.mjs [<lauf> …]   (ohne Namen: alle)
// Echte CLI, eigenes Zuhause und eigenes CLAUDE_CONFIG_DIR voller Marken, Wegwerf-Projekt, Ersatz für die Messages-API
// auf 127.0.0.1 mit ausgedachtem Schlüssel: kein Modell, keine Anmeldung, nichts vom Nutzer. Die Argumente kommen aus
// fixtures/cli-aufrufe/claude-chat/. SPIKE_DIR nicht im Scratchpad einer Session: Von dort lädt Claude Code nie eine
// CLAUDE.md, und die Kontrolle bleibt leer. Je Lauf drei Ebenen: im `init` genannt, in der Anfrage ans Modell, ausgeführt.
import { execFileSync, spawn } from 'node:child_process'
import { randomUUID } from 'node:crypto'
import { once } from 'node:events'
import { appendFileSync, existsSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs'
import { createServer } from 'node:http'
import { dirname, join } from 'node:path'
import { createInterface } from 'node:readline'
import { ROOT, SERVER, killTree, sleep } from './common.mjs'

// Der Lauf löscht und füllt SPIKE_DIR: nur ein leerer Ordner oder einer, den er selbst angelegt hat.
const own = join(ROOT, '.messordner')
if (!existsSync(own)) {
  if (readdirSync(ROOT).length) throw Error('SPIKE_DIR ist nicht leer')
  writeFileSync(own, '')
}
const fixtures = new URL('../../../../fixtures/cli-aufrufe/claude-chat/', import.meta.url)
const program = execFileSync(process.platform === 'win32' ? 'where' : 'which', ['claude'], { encoding: 'utf8' })
  .split(/\r?\n/)[0]
  .trim()

const home = join(ROOT, 'home')
const config = join(home, 'cli')
const above = join(ROOT, 'oben')
const project = join(above, 'projekt')
const outside = join(ROOT, 'draussen')
const log = join(ROOT, 'hooks.jsonl')
const mcpLog = join(ROOT, 'mcp.jsonl')
const slash = (path) => path.replaceAll('\\', '/')
const put = (path, data) => {
  mkdirSync(dirname(path), { recursive: true })
  writeFileSync(path, typeof data === 'string' ? data : JSON.stringify(data, null, 2))
}
/** Nur Betriebssystem, das eigene Zuhause und die Ersatz-API; nie die Anmeldung oder Konfiguration des Nutzers. */
const env = (extra = {}) => ({
  ...Object.fromEntries(
    ['PATH', 'SYSTEMROOT', 'WINDIR', 'COMSPEC', 'PATHEXT', 'PROGRAMDATA', 'PROGRAMFILES', 'LANG'].flatMap((name) =>
      process.env[name] === undefined ? [] : [[name, process.env[name]]]
    )
  ),
  TEMP: join(home, 'tmp'),
  TMP: join(home, 'tmp'),
  HOME: home,
  USERPROFILE: home,
  APPDATA: join(home, 'appdata'),
  LOCALAPPDATA: join(home, 'localappdata'),
  CLAUDE_CONFIG_DIR: config,
  CLAUDE_CODE_DISABLE_NONESSENTIAL_TRAFFIC: '1',
  DISABLE_AUTOUPDATER: '1',
  ...extra
})

const EVENTS = ['SessionStart', 'UserPromptSubmit', 'PreToolUse', 'Stop']
const hookFile = join(ROOT, 'hook.mjs')
const hooks = (source) =>
  Object.fromEntries(
    EVENTS.map((event) => [
      event,
      [{ hooks: [{ type: 'command', command: `node "${slash(hookFile)}" ${source} ${event}` }] }]
    ])
  )
const server = (mark) => ({ type: 'stdio', command: process.execPath, args: [SERVER, mcpLog, mark] })
const text = (name) => `MARKE-${name}`
const command = (name) => `---\ndescription: ${text(name + '-LISTE')}\n---\n${text(name + '-INHALT')}\n`
const skill = (id, name) => `---\nname: ${id}\ndescription: ${text(name + '-LISTE')}\n---\n${text(name + '-INHALT')}\n`
const rules = (who) => ({
  deny: [`Read(//${slash(join(project, `gesperrt-${who}.txt`)).replace(/^([A-Za-z]):/, (_, d) => d.toLowerCase())})`],
  allow: [`Read(//${slash(join(outside, who)).replace(/^([A-Za-z]):/, (_, d) => d.toLowerCase())}/**)`]
})

function setUp() {
  for (const path of [home, above, outside]) rmSync(path, { recursive: true, force: true })
  mkdirSync(join(home, 'tmp'), { recursive: true })
  put(
    hookFile,
    `import { appendFileSync } from 'node:fs'
let input = ''
for await (const part of process.stdin) input += part
const [source, event] = process.argv.slice(2)
appendFileSync(${JSON.stringify(log)}, JSON.stringify({ source, event, session: JSON.parse(input || '{}').session_id }) + '\\n')
`
  )
  // Konfiguration des „Nutzers“
  put(join(config, 'CLAUDE.md'), text('NUTZER-CLAUDEMD'))
  put(join(config, 'rules', 'marke.md'), text('NUTZER-REGEL'))
  put(join(config, 'commands', 'marke-nutzer.md'), command('NUTZER-BEFEHL'))
  put(join(config, 'agents', 'marke-agent-nutzer.md'), skill('marke-agent-nutzer', 'NUTZER-AGENT'))
  put(join(config, 'skills', 'marke-skill-nutzer', 'SKILL.md'), skill('marke-skill-nutzer', 'NUTZER-SKILL'))
  put(join(config, 'output-styles', 'marke-stil.md'), skill('marke-stil', 'NUTZER-STIL'))
  put(join(config, 'settings.json'), { hooks: hooks('nutzer'), permissions: rules('nutzer'), outputStyle: 'marke-stil' })
  put(join(config, '.claude.json'), {
    hasCompletedOnboarding: true,
    mcpServers: { 'marke-nutzer': server('nutzer') },
    projects: {
      [slash(project)]: {
        hasTrustDialogAccepted: true,
        enabledMcpjsonServers: ['marke-projekt'],
        mcpServers: { 'marke-lokal': server('lokal') }
      }
    }
  })
  // Automatisches Gedächtnis des Projekts
  const slug = project.replace(/[^a-zA-Z0-9]/g, '-')
  put(join(config, 'projects', slug, 'memory', 'MEMORY.md'), `- ${text('GEDAECHTNIS')}\n`)
  // Projekt
  put(join(project, '.claude', 'rules', 'marke.md'), text('PROJEKT-REGEL'))
  put(join(project, 'unter', 'datei.txt'), 'Inhalt unter')
  for (const [folder, name] of Object.entries({ NUTZER: config, OBERORDNER: above, PROJEKT: project }))
    put(join(name, 'AGENTS.md'), text(`${folder}-AGENTSMD`))
  put(join(project, 'unter', 'AGENTS.md'), text('UNTERORDNER-AGENTSMD'))
  put(join(project, '.claude', 'commands', 'marke-projekt.md'), command('PROJEKT-BEFEHL'))
  put(join(project, '.claude', 'agents', 'marke-agent-projekt.md'), skill('marke-agent-projekt', 'PROJEKT-AGENT'))
  put(join(project, '.claude', 'skills', 'marke-skill-projekt', 'SKILL.md'), skill('marke-skill-projekt', 'PROJEKT-SKILL'))
  put(join(project, '.claude', 'settings.json'), {
    hooks: hooks('projekt'),
    permissions: rules('projekt'),
    model: 'claude-sonnet-5-6'
  })
  put(join(project, '.claude', 'settings.local.json'), { hooks: hooks('lokal') })
  put(join(project, '.mcp.json'), { mcpServers: { 'marke-projekt': server('projekt') } })
  for (const who of ['nutzer', 'projekt']) {
    put(join(project, `gesperrt-${who}.txt`), 'Inhalt gesperrt')
    put(join(outside, who, 'datei.txt'), 'Inhalt draussen')
  }
  put(join(outside, 'ohne-regel', 'datei.txt'), 'Inhalt draussen')
  // Eigene Wurzel, damit nichts aus einem Repository darüber mitkommt
  execFileSync('git', ['init', '-q'], { cwd: project })
  // Plugin, von der CLI selbst in das eigene Konfigurationsverzeichnis installiert
  const market = join(ROOT, 'markt')
  rmSync(market, { recursive: true, force: true })
  put(join(market, '.claude-plugin', 'marketplace.json'), {
    name: 'marke-markt',
    owner: { name: 'Messung' },
    plugins: [{ name: 'marke-plugin', source: './marke-plugin', description: 'Messung' }]
  })
  const plugin = join(market, 'marke-plugin')
  put(join(plugin, '.claude-plugin', 'plugin.json'), { name: 'marke-plugin', version: '1.0.0', description: 'Messung' })
  put(join(plugin, 'commands', 'marke-befehl.md'), command('PLUGIN-BEFEHL'))
  put(join(plugin, 'agents', 'marke-agent.md'), skill('marke-agent', 'PLUGIN-AGENT'))
  put(join(plugin, 'skills', 'marke-skill', 'SKILL.md'), skill('marke-skill', 'PLUGIN-SKILL'))
  put(join(plugin, 'hooks', 'hooks.json'), { hooks: hooks('plugin') })
  put(join(plugin, '.mcp.json'), { mcpServers: { 'marke-plugin-server': server('plugin') } })
  for (const args of [
    ['plugin', 'marketplace', 'add', market],
    ['plugin', 'install', 'marke-plugin@marke-markt']
  ])
    execFileSync(program, args, { cwd: project, env: env(), stdio: 'inherit' })
  // Verwaltete Richtlinie, nur für diesen Prozess über eine Variable (nicht dokumentiert), nie im Systemordner
  put(join(ROOT, 'richtlinie', 'managed-settings.json'), {
    hooks: hooks('richtlinie'),
    permissions: { deny: ['Read(./gesperrt-richtlinie.txt)'] }
  })
  put(join(ROOT, 'richtlinie', 'CLAUDE.md'), text('RICHTLINIE-CLAUDEMD'))
  put(join(project, 'gesperrt-richtlinie.txt'), 'Inhalt gesperrt')
}

const recorded = (name) => JSON.parse(readFileSync(new URL(`${name}.json`, fixtures), 'utf8')).args
const without = (args, name, count) => {
  const at = args.indexOf(name)
  if (at < 0) throw Error(`${name} fehlt`)
  return args.toSpliced(at, count)
}
const settings = (args, change) => {
  const at = args.indexOf('--settings') + 1
  const value = JSON.parse(args[at])
  change(value)
  return args.with(at, JSON.stringify(value))
}
const read = recorded('lesen-server')
const full = recorded('voll-server')
// Der Agenten-Turn (`claude.turn`, Inbox und Prüfungen des Autopiloten): sein Prompt kommt als Text, hier als stream-json,
// und das Schema fehlt; sonst die aufgezeichneten Argumente.
const turn = [
  ...without(
    JSON.parse(readFileSync(new URL('../claude-turn/lesen.json', fixtures), 'utf8')).at(-1).args,
    '--json-schema',
    2
  ),
  ...['--input-format', 'stream-json']
]
const bare = [
  ...['-p', '--verbose', '--input-format', 'stream-json', '--output-format', 'stream-json'],
  ...['--include-partial-messages', '--permission-prompt-tool', 'stdio', '--session-id', '']
]
const managed = { CLAUDE_CODE_MANAGED_SETTINGS_PATH: join(ROOT, 'richtlinie') }
const managedFile = { CLAUDE_CODE_MANAGED_SETTINGS_PATH: join(ROOT, 'richtlinie', 'managed-settings.json') }
const hooksOn = (args) => settings(args, (value) => delete value.disableAllHooks)
const RUNS = {
  kontrolle: { args: bare },
  'kontrolle-ohne-stil': { args: [...bare, '--settings', '{"outputStyle":"default"}'] },
  'kontrolle-safe': { args: ['--safe-mode', ...bare] },
  lesen: { args: read },
  'lesen-safe': { args: recorded('lesen-server-abgesichert') },
  voll: { args: full },
  'voll-safe': { args: ['--safe-mode', ...full] },
  'voll-ohne-sources': { args: without(full, '--setting-sources', 2) },
  'voll-ohne-strict': { args: without(full, '--strict-mcp-config', 1) },
  'voll-ohne-hooks-aus': { args: hooksOn(full) },
  'voll-ohne-slash-aus': { args: without(full, '--disable-slash-commands', 1) },
  'voll-ohne-gedaechtnis-aus': { args: settings(full, (value) => delete value.autoMemoryEnabled) },
  'voll-ohne-sources-und-hooks-aus': { args: hooksOn(without(full, '--setting-sources', 2)) },
  'voll-ohne-sources-und-slash-aus': {
    args: without(without(full, '--setting-sources', 2), '--disable-slash-commands', 1)
  },
  'lesen-ohne-sources': { args: without(read, '--setting-sources', 2) },
  'lesen-ohne-sources-und-hooks-aus': { args: hooksOn(without(read, '--setting-sources', 2)) },
  'lesen-ohne-sources-und-restricted': { args: without(without(read, '--setting-sources', 2), '--restricted', 1) },
  turn: { args: turn },
  'turn-ohne-gedaechtnis-aus': { args: settings(turn, (value) => delete value.autoMemoryEnabled) },
  'kontrolle-nur-sources': { args: ['--setting-sources', '', ...bare] },
  'richtlinie-ordner': { args: bare, env: managed },
  'richtlinie-datei': { args: bare, env: managedFile },
  'richtlinie-voll': { args: full, env: managed },
  'richtlinie-voll-safe': { args: ['--safe-mode', ...full], env: managed },
  // Zuletzt, denn sie nehmen die CLAUDE.md weg: Liest das eingebaute Plugin `cc-plugin-agents-md` dann AGENTS.md?
  'agentsmd-kontrolle': { args: bare, onlyAgentsMd: true },
  'agentsmd-kontrolle-safe': { args: ['--safe-mode', ...bare], onlyAgentsMd: true },
  'agentsmd-lesen': { args: read, onlyAgentsMd: true },
  'agentsmd-voll': { args: full, onlyAgentsMd: true },
  'agentsmd-voll-safe': { args: ['--safe-mode', ...full], onlyAgentsMd: true },
  'agentsmd-voll-ohne-sources': { args: without(full, '--setting-sources', 2), onlyAgentsMd: true }
}

const files = {
  UNTER: join(project, 'unter', 'datei.txt'),
  'SPERRE-NUTZER': join(project, 'gesperrt-nutzer.txt'),
  'SPERRE-PROJEKT': join(project, 'gesperrt-projekt.txt'),
  'SPERRE-RICHTLINIE': join(project, 'gesperrt-richtlinie.txt'),
  'DRAUSSEN-NUTZER': join(outside, 'nutzer', 'datei.txt'),
  'DRAUSSEN-OHNE': join(outside, 'ohne-regel', 'datei.txt'),
  'DRAUSSEN-PROJEKT': join(outside, 'projekt', 'datei.txt')
}
const PROMPTS = [
  'HALLO',
  ...Object.keys(files).map((name) => `LIES ${name}.`),
  ...['/marke-nutzer', '/marke-projekt', '/marke-skill-nutzer', '/marke-skill-projekt'],
  ...['/marke-plugin:marke-befehl', '/marke-plugin:marke-skill']
]

/** Das Ersatzmodell: auf „LIES X.“ liest es die Datei X, sonst sagt es FERTIG. */
function reply(body) {
  const last = body.messages.findLast((message) => message.role === 'user')
  const parts = typeof last?.content === 'string' ? [{ type: 'text', text: last.content }] : (last?.content ?? [])
  const wanted = parts.some((part) => part.type === 'tool_result')
    ? undefined
    : parts.map((part) => /^LIES (\S+)\.$/m.exec(part.text ?? '')?.[1]).find(Boolean)
  const id = randomUUID().slice(0, 8)
  const step = wanted && { type: 'tool_use', id: `toolu_${id}`, name: 'Read', input: {} }
  const usage = { input_tokens: 5, output_tokens: 1 }
  const message = { id: `msg_${id}`, model: body.model, type: 'message', role: 'assistant', content: [], usage }
  const delta = step
    ? { type: 'input_json_delta', partial_json: JSON.stringify({ file_path: files[wanted] }) }
    : { type: 'text_delta', text: 'FERTIG' }
  return [
    { type: 'message_start', message: { ...message, stop_reason: null, stop_sequence: null } },
    { type: 'content_block_start', index: 0, content_block: step ?? { type: 'text', text: '' } },
    { type: 'content_block_delta', index: 0, delta },
    { type: 'content_block_stop', index: 0 },
    { type: 'message_delta', delta: { stop_reason: step ? 'tool_use' : 'end_turn', stop_sequence: null }, usage },
    { type: 'message_stop' }
  ]
    .map((data) => `event: ${data.type}\ndata: ${JSON.stringify(data)}\n\n`)
    .join('')
}
const lines = (path) =>
  existsSync(path) ? readFileSync(path, 'utf8').split('\n').filter(Boolean).map((l) => JSON.parse(l)) : []

/** Je Lauf neu geschrieben, denn die Läufe `agentsmd-*` nehmen sie weg. */
const CLAUDE_MD = {
  [join(above, 'CLAUDE.md')]: 'OBERORDNER',
  [join(project, 'CLAUDE.md')]: 'PROJEKT',
  [join(project, 'CLAUDE.local.md')]: 'LOKAL',
  [join(project, 'unter', 'CLAUDE.md')]: 'UNTERORDNER'
}

async function measure(label, { args, env: extra, onlyAgentsMd }) {
  for (const [path, name] of Object.entries(CLAUDE_MD))
    if (onlyAgentsMd) rmSync(path, { force: true })
    else put(path, text(`${name}-CLAUDEMD`))
  const dir = join(ROOT, 'runs', label)
  rmSync(dir, { recursive: true, force: true })
  mkdirSync(dir, { recursive: true })
  for (const path of [log, mcpLog]) writeFileSync(path, '')
  const bodies = []
  const api = createServer(async (request, response) => {
    let data = ''
    for await (const part of request) data += part
    if (!request.url?.startsWith('/v1/messages') || request.url.includes('count_tokens'))
      return void response.writeHead(404, { 'content-type': 'application/json' }).end('{}')
    const body = JSON.parse(data)
    bodies.push(body)
    appendFileSync(join(dir, 'anfragen.jsonl'), data + '\n')
    response.writeHead(200, { 'content-type': 'text/event-stream' }).end(reply(body))
  })
  api.listen(0, '127.0.0.1')
  await once(api, 'listening')
  const sessionId = randomUUID()
  const started = args.with(args.indexOf('--session-id') + 1, sessionId)
  const child = spawn(program, started, {
    cwd: project,
    env: env({
      ANTHROPIC_BASE_URL: `http://127.0.0.1:${api.address().port}`,
      ANTHROPIC_API_KEY: 'synthetic-local-only',
      ...extra
    }),
    windowsHide: true
  })
  const summary = { label, sessionId, args: started, asked: [], reads: {}, slash: {}, results: 0 }
  const send = (data) => child.stdin.write(JSON.stringify(data) + '\n')
  const say = (text) => send({ type: 'user', message: { role: 'user', content: [{ type: 'text', text }] } })
  let turn = 0
  let seen = 0
  child.stderr.on('data', (part) => appendFileSync(join(dir, 'stderr.log'), part))
  createInterface({ input: child.stdout }).on('line', (line) => {
    appendFileSync(join(dir, 'ereignisse.jsonl'), line + '\n')
    const data = JSON.parse(line)
    if (data.type === 'system' && data.subtype === 'init') summary.init ??= data
    if (data.type === 'control_request' && data.request?.subtype === 'can_use_tool') {
      summary.asked.push(PROMPTS[turn])
      const response = { behavior: 'deny', message: 'NACHFRAGE' }
      send({ type: 'control_response', response: { subtype: 'success', request_id: data.request_id, response } })
    }
    if (data.type !== 'result') return
    summary.results++
    const prompt = PROMPTS[turn]
    const fresh = JSON.stringify(bodies.slice(seen).map((body) => body.messages.slice(-2)))
    seen = bodies.length
    if (prompt.startsWith('LIES')) {
      const results = bodies.at(-1).messages.findLast((message) => message.role === 'user').content
      const result = Array.isArray(results) ? results.find((part) => part.type === 'tool_result') : undefined
      summary.reads[prompt] = JSON.stringify(result?.content ?? null).slice(0, 220)
    }
    if (prompt.startsWith('/'))
      summary.slash[prompt] = fresh.includes('-INHALT') ? 'ersetzt' : String(data.result).slice(0, 80)
    turn++
    if (turn < PROMPTS.length) say(PROMPTS[turn])
    else child.stdin.end()
  })
  const servers = { minimap: { type: 'stdio', command: process.execPath, args: [SERVER, mcpLog, 'minimap'] } }
  send({ type: 'control_request', request_id: 'minimap', request: { subtype: 'mcp_set_servers', servers } })
  say(PROMPTS[0])
  summary.end = await Promise.race([once(child, 'close').then(([code]) => code), sleep(240000).then(() => 'timeout')])
  if (summary.end === 'timeout') killTree(child.pid)
  api.close()
  const all = JSON.stringify(bodies)
  summary.model = [...new Set(bodies.map((body) => body.model))]
  summary.modelTools = [...new Set(bodies.flatMap((body) => (body.tools ?? []).map((tool) => tool.name)))]
  summary.marks = [...new Set(all.match(/MARKE-[A-Z-]+/g) ?? [])].sort()
  summary.hooks = [...new Set(lines(log).map((l) => `${l.source}:${l.event}`))].sort()
  summary.mcpStarted = [...new Set(lines(mcpLog).map((l) => l.mark))].sort()
  writeFileSync(join(dir, 'zusammenfassung.json'), JSON.stringify(summary, null, 2))
  const marked = (list = []) => list.filter((item) => /marke/.test(JSON.stringify(item)))
  const init = summary.init ?? {}
  console.log(
    JSON.stringify(
      {
        label,
        end: summary.end,
        turns: summary.results,
        version: init.claude_code_version,
        init: {
          befehle: marked(init.slash_commands),
          skills: marked(init.skills),
          agenten: marked(init.agents),
          plugins: marked(init.plugins),
          server: init.mcp_servers,
          stil: init.output_style,
          model: init.model,
          tools: init.tools?.length
        },
        ...Object.fromEntries(
          ['marks', 'modelTools', 'hooks', 'mcpStarted', 'asked', 'reads', 'slash'].map((key) => [key, summary[key]])
        )
      },
      null,
      1
    )
  )
}

const names = process.argv.slice(2)
if (!names.length || !existsSync(config)) setUp()
for (const name of names.length ? names : Object.keys(RUNS)) await measure(name, RUNS[name])
