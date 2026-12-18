// Forschung 03/04. Ausschließlich isolierte Testdaten und keine Modellaufträge.
import { execFileSync, spawn } from 'node:child_process'
import { createInterface } from 'node:readline'
import { once } from 'node:events'
import { mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { join, isAbsolute } from 'node:path'
import { tmpdir } from 'node:os'
import { setTimeout as delay } from 'node:timers/promises'
import { createHash, randomUUID } from 'node:crypto'
import { createRequire } from 'node:module'

const bin = process.argv[2]
if (!bin || !isAbsolute(bin)) throw Error('Absoluten Pfad zu codex.exe angeben')
const root = mkdtempSync(join(tmpdir(), 'minimap-codex-probe-'))
const cwd = join(root, 'projekt'),
  sub = join(cwd, 'unterordner')
mkdirSync(sub, { recursive: true })
const clients = new Set()
const profiles = new Set()
const report = {}
function options(profile = 'a') {
  const home = join(root, profile)
  mkdirSync(home, { recursive: true })
  const config = `model_provider = "localprobe"
model = "gpt-5"
check_for_update_on_startup = false
cli_auth_credentials_store = "file"
[analytics]
enabled = false
[feedback]
enabled = false
[model_providers.localprobe]
name = "localprobe"
base_url = "http://127.0.0.1:1/v1"
wire_api = "responses"
requires_openai_auth = false
request_max_retries = 0
stream_max_retries = 0
[features]
shell_snapshot = false
shell_tool = false
unified_exec = false
plugins = false
`
  if (!profiles.has(home)) {
    writeFileSync(
      join(home, 'config.toml'),
      config + '\n[projects.' + JSON.stringify(cwd) + ']\ntrust_level = "trusted"\n',
      { flag: 'wx' }
    )
    profiles.add(home)
  }
  const env = Object.fromEntries(
    Object.entries(process.env).filter(([k]) => /^(PATH|SystemRoot|WINDIR|COMSPEC|PATHEXT|LANG|LC_ALL)$/i.test(k))
  )
  for (const k of ['HOME', 'USERPROFILE', 'APPDATA', 'LOCALAPPDATA', 'TEMP', 'TMP', 'CODEX_HOME']) env[k] = home
  for (const k of ['HTTP_PROXY', 'HTTPS_PROXY', 'ALL_PROXY']) env[k] = 'http://127.0.0.1:1'
  env.TOKIO_WORKER_THREADS = '1'
  env.RAYON_NUM_THREADS = '1'
  return { env, cwd, windowsHide: true }
}
async function server(profile) {
  const child = spawn(bin, ['app-server', '--listen', 'stdio://'], options(profile))
  const pending = new Map(),
    started = []
  let serial = 0
  child.stderr.resume()
  const send = (msg) => child.stdin.write(JSON.stringify(msg) + '\n')
  const lines = createInterface({ input: child.stdout })
  lines.on('line', (line) => {
    const message = JSON.parse(line)
    if (message.method === 'thread/started') started.push(message.params.thread.id)
    if (message.method && message.id != null) send({ id: message.id, error: { code: -32601, message: 'unsupported' } })
    else pending.get(message.id)?.(message)
  })
  async function close() {
    clients.delete(close)
    if (child.exitCode !== null) return
    const exited = once(child, 'close')
    child.stdin.end()
    const timer = setTimeout(() => child.kill(), 2500)
    await exited
    clearTimeout(timer)
  }
  clients.add(close)
  function call(method, params = {}) {
    if (method === 'turn/start') throw Error('Kein Auftrag in dieser Probe')
    const id = ++serial
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => reject(Error(method + ' timeout')), 15000)
      pending.set(id, (message) => {
        clearTimeout(timer)
        pending.delete(id)
        if (message.error) {
          console.log(
            method,
            message.error.code,
            /active writer/i.test(message.error.message)
              ? 'active writer'
              : /not loaded/.test(message.error.message)
                ? 'not loaded'
                : /not found/.test(message.error.message)
                  ? 'not found'
                  : 'other'
          )
        }
        resolve(
          message.result ?? { error: message.error?.code, activeWriter: /active writer/i.test(message.error?.message) }
        )
      })
      send({ id, method, params })
    })
  }
  const init = await call('initialize', {
    clientInfo: { name: 'minimap_probe', version: '1.0.0' },
    capabilities: { experimentalApi: true }
  })
  if (init.error) throw Error('initialize')
  send({ method: 'initialized' })
  return { call, close, started }
}

// Synthetische Altbestände für Paginierung und Filter. Keinen vorhandenen Verlauf verändern.
function fixtures(worktree) {
  const home = join(root, 'c')
  const ids = []
  const date = new Date().toISOString().slice(0, 10)
  const folder = join(home, 'sessions', ...date.split('-'))
  mkdirSync(folder, { recursive: true })
  const archive = join(home, 'archived_sessions')
  if (worktree) mkdirSync(archive)
  const sources = ['cli', 'vscode', 'cli', 'exec']
  if (worktree) sources.push('cli', 'cli')
  for (const [index, source] of sources.entries()) {
    const id = randomUUID()
    ids.push(id)
    const timestamp = date + 'T02:03:0' + index + '.000Z'
    const events = [
      {
        timestamp,
        type: 'session_meta',
        payload: {
          id,
          timestamp,
          cwd: index === 2 ? sub : index === 4 ? worktree : cwd,
          originator: 'minimap_probe',
          cli_version: '0.175.0',
          source,
          model_provider: 'localprobe'
        }
      },
      {
        timestamp,
        type: 'event_msg',
        payload: { type: 'user_message', message: 'Beispiel ' + index, images: [], local_images: [], text_elements: [] }
      },
      {
        timestamp,
        type: 'response_item',
        payload: { type: 'message', role: 'user', content: [{ type: 'input_text', text: 'Beispiel ' + index }] }
      }
    ]
    writeFileSync(
      join(index === 5 ? archive : folder, 'rollout-' + timestamp.slice(0, 19).replaceAll(':', '-') + '-' + id + '.jsonl'),
      events.map((v) => JSON.stringify(v) + '\n').join(''),
      { flag: 'wx' }
    )
  }
  return ids
}
function makeWorktree() {
  const worktree = join(root, 'zweiter-ordner')
  const opts = options('git')
  opts.env.GIT_CONFIG_NOSYSTEM = '1'
  opts.env.GIT_CONFIG_GLOBAL = join(root, 'nicht-vorhanden')
  const git = (...args) => execFileSync('git', args, { ...opts, stdio: 'pipe' })
  git('init', '--template=', '--quiet')
  git('-c', 'user.name=Probe', '-c', 'user.email=probe@example.invalid', 'commit', '--allow-empty', '-m', 'Probe')
  git('worktree', 'add', '--detach', worktree, 'HEAD')
  return worktree
}
function snapshot() {
  const home = join(root, 'c')
  const result = new Map()
  for (const entry of readdirSync(home, { recursive: true, withFileTypes: true })) {
    if (!entry.isFile()) continue
    const path = join(entry.parentPath, entry.name)
    try {
      result.set(path, createHash('sha256').update(readFileSync(path)).digest('hex'))
    } catch {
      result.set(path, 'unlesbar')
    }
  }
  return result
}
function differences(before, after) {
  const changes = {}
  for (const path of new Set([...before.keys(), ...after.keys()])) {
    if (before.get(path) === after.get(path)) continue
    const group = path.endsWith('.jsonl') ? 'rollout' : path.match(/[^/\\]+\.sqlite(?:-wal|-shm)?$/)?.[0] ?? 'other'
    changes[group] = (changes[group] ?? 0) + 1
  }
  return changes
}
async function discovery(extended = false) {
  const worktree = extended ? makeWorktree() : undefined
  const ids = fixtures(worktree)
  options('c')
  const initial = snapshot()
  const c = await server('c')
  const list = async (params = {}) => {
    const found = []
    let cursor,
      pages = 0
    do {
      const page = await c.call('thread/list', { ...params, cursor, limit: 1 })
      if (!page.data) return page.error
      pages++
      for (const it of page.data) found.push(ids.indexOf(it.id))
      cursor = page.nextCursor
    } while (cursor && pages < 8)
    return { pages, found }
  }
  await delay(800)
  if (extended) {
    const boot = snapshot()
    await delay(800)
    const idle = snapshot()
    const db = await list({ useStateDbOnly: true })
    const afterDb = snapshot()
    const regular = await list()
    const afterList = snapshot()
    report.changes = {
      boot: differences(initial, boot),
      idle: differences(boot, idle),
      db,
      dbChanges: differences(idle, afterDb),
      regular,
      listChanges: differences(afterDb, afterList),
      worktree: await list({ cwd: worktree })
    }
  }
  const params = { threadId: ids[0] }
  report.discovery = {
    all: await list(),
    root: await list({ cwd }),
    both: await list({ cwd: [cwd, sub] }),
    exec: await list({ sourceKinds: ['exec'] }),
    archived: await list({ archived: true })
  }
  for (const [key, method] of [
    ['turns', 'thread/turns/list'],
    ['items', 'thread/items/list']
  ]) {
    const result = await c.call(method, params)
    report.discovery[key] = result.data?.length ?? result.error
  }
  report.discovery.read = (await c.call('thread/read', params)).thread?.status.type
  report.discovery.loaded = (await c.call('thread/loaded/list')).data?.length
  report.discovery.started = c.started.length
  await c.close()
  if (extended) report.changes.total = differences(initial, snapshot())
}
async function terminal(threadId) {
  if (!process.argv[3]) return
  const pty = createRequire(import.meta.url)(process.argv[3])
  const opts = { ...options(), name: 'xterm-256color', cols: 110, rows: 30 }
  const shell = pty.spawn(bin, ['--no-daemon', 'resume', threadId], opts)
  let exited = false,
    screen = ''
  const done = new Promise((resolve) =>
    shell.onExit(() => {
      exited = true
      resolve()
    })
  )
  shell.onData((data) => {
    screen += data
    if (data.includes('\x1b[6n')) shell.write('\x1b[1;1R')
    if (data.includes('\x1b[c')) shell.write('\x1b[?1;2c')
  })
  try {
    await delay(20000)
    const check = await server()
    const resumed = await check.call('thread/resume', { threadId, excludeTurns: true })
    report.terminal = {
      exited,
      loading: /resuming session/i.test(screen),
      model: /gpt-5/.test(screen),
      screenId: screen.includes(threadId),
      error: /error|failed|not found/i.test(screen),
      secondResume: resumed.thread?.id === threadId || resumed.error,
      activeWriter: resumed.activeWriter
    }
    await check.close()
  } finally {
    if (!exited) shell.kill()
    await Promise.race([done, delay(1200)])
  }
}
// Keine Nutzereingabe. Nur Steuerantworten auf Terminalabfragen.
async function overlap(named) {
  const pty = createRequire(import.meta.url)(process.argv[3])
  const ids = []
  if (named) {
    const owner = await server()
    for (const name of ['Eins', 'Zwei']) {
      const { thread } = await owner.call('thread/start', { cwd })
      if (!thread || (await owner.call('thread/name/set', { threadId: thread.id, name })).error) throw Error('Name')
      ids.push(thread.id)
    }
    await owner.close()
  }
  const sessions = []
  async function observe() {
    const observer = await server()
    try {
      const page = await observer.call('thread/list', { cwd })
      const loaded = await observer.call('thread/loaded/list')
      const result = {
        count: page.data?.length ?? page.error,
        known: ids.map(id => page.data?.some(row => row.id === id)),
        loaded: loaded.data?.length ?? loaded.error,
        resume: []
      }
      for (const threadId of ids) {
        const reply = await observer.call('thread/resume', { threadId, excludeTurns: true })
        result.resume.push(reply.activeWriter ? 'busy' : reply.thread?.id === threadId ? 'same' : reply.error)
      }
      return result
    } finally {
      await observer.close()
    }
  }
  async function end() {
    for (const entry of sessions) if (!entry.state.exited) entry.shell.kill()
    await Promise.race([Promise.all(sessions.map(s => s.done)), delay(3000)])
    return sessions.map(s => s.state.exited)
  }
  try {
    for (let i = 0; i < 3; i++) {
      const args = ids[i] ? ['--no-daemon', 'resume', ids[i]] : ['--no-daemon']
      const shell = pty.spawn(bin, args, { ...options(), name: 'xterm-256color', cols: 110, rows: 30 })
      const state = { exited: false, model: false, screenId: false }
      const done = new Promise(resolve => shell.onExit(() => {
        state.exited = true
        resolve()
      }))
      sessions.push({ shell, state, done })
      let tail = ''
      shell.onData(data => {
        const text = tail + data
        state.model ||= text.includes('gpt-5')
        state.screenId ||= ids.some(id => text.includes(id))
        tail = text.slice(-80)
        if (data.includes('\x1b[6n')) shell.write('\x1b[1;1R')
        if (data.includes('\x1b[c')) shell.write('\x1b[?1;2c')
      })
    }
    await delay(20000)
    report.before = sessions.map(s => ({ ...s.state }))
    report.live = await observe()
  } finally {
    report.ended = await end()
  }
  report.after = await observe()
}
async function run() {
  const cli = (...args) => execFileSync(bin, args, { ...options(), encoding: 'utf8', timeout: 8000 })
  report.version = cli('--version').trim()
  report.remote = cli('--help').includes('--remote')
  report.resumeArg = cli('resume', '--help').includes('SESSION_ID')
  if (process.argv[4] === '--overlap') return overlap(true)
  if (process.argv[4] === '--direct') return overlap(false)
  if (process.argv[3] === '--discovery') return discovery(true)
  if (process.argv[4] === '--terminal') {
    const owner = await server()
    const saved = (await owner.call('thread/start', { cwd })).thread.id
    await owner.call('thread/name/set', { threadId: saved, name: 'Ohne Auftrag' })
    await owner.close()
    await terminal(saved)
    return
  }
  const a = await server()
  const open = await a.call('thread/start', { cwd })
  if (!open.thread) throw Error('thread/start')
  const threadId = open.thread.id
  report.origin = open.thread.source
  report.hasPath = !!open.thread.path
  const b = await server()
  const empty = (await a.call('thread/start', { cwd })).thread.id
  const named = (await a.call('thread/start', { cwd })).thread.id
  await a.call('thread/name/set', { threadId: named, name: 'Ohne Auftrag' })
  report.distinct = new Set([empty, named, threadId]).size === 3
  const params = { threadId }
  const check = async (c) => {
    const list = await c.call('thread/list')
    const read = await c.call('thread/read', params)
    return { listed: list.data?.some((row) => row.id === threadId), read: read.thread?.status.type ?? read.error }
  }
  report.a = await check(a)
  report.b = await check(b)
  await a.call('thread/name/set', { threadId, name: 'Beispiel' })
  await delay(500)
  report.bAfterName = await check(b)
  await a.call('thread/inject_items', {
    threadId,
    items: [{ type: 'message', role: 'user', content: [{ type: 'input_text', text: 'Fiktives Beispiel' }] }]
  })
  await delay(500)
  report.bAfterItem = await check(b)
  report.bReadOnlyStarts = b.started.length
  const second = await b.call('thread/resume', { threadId, excludeTurns: true })
  report.bResume = { same: second.thread?.id === threadId, activeWriter: second.activeWriter }
  report.loaded = []
  for (const client of [a, b]) report.loaded.push((await client.call('thread/loaded/list')).data?.includes(threadId))
  await b.close()
  await a.close()
  const d = await server()
  report.afterRestart = await check(d)
  for (const [k, id] of [
    ['empty', empty],
    ['named', named],
    ['item', threadId]
  ]) {
    const read = await d.call('thread/read', { threadId: id })
    const resume = await d.call('thread/resume', { threadId: id, excludeTurns: true })
    report[k] = { read: read.thread?.status.type ?? read.error, resume: resume.thread?.id === id || resume.error }
  }
  await d.close()
  const e = await server('b')
  report.otherHome = await check(e)
  await e.close()
  await discovery()
  await terminal(named)
}
try {
  await run()
} finally {
  await Promise.all([...clients].map((close) => close()))
  console.log(JSON.stringify(report, null, 2))
  rmSync(root, { recursive: true, force: true, maxRetries: 5 })
}
