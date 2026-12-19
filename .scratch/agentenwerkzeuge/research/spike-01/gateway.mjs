// Spike agentenwerkzeuge/01, Wegwerf-Code. Das Gateway, wie es im Hauptprozess
// von Minimap liefe (Studio-Muster, src/main/adapters/studio-tool/host.ts):
// Es hält die Rechte des Aufrufers je Token, lauscht an einer Pipe, prüft jeden
// Aufruf und führt das deklarative Werkzeug selbst aus. Der MCP-Prozess
// (server.mjs) hat keine Rechte und reicht nur weiter.
import { randomBytes, randomUUID } from 'node:crypto'
import { appendFileSync, readdirSync, readFileSync } from 'node:fs'
import { readFile, realpath, stat } from 'node:fs/promises'
import { createServer } from 'node:net'
import { tmpdir } from 'node:os'
import { isAbsolute, join, relative, resolve, sep } from 'node:path'

/** Geschlossene Menge der Gründe für eine Ablehnung. */
export const REASONS = Object.freeze([
  'token-missing',
  'token-invalid',
  'gateway-unreachable',
  'gateway-gone',
  'tool-unknown',
  'input-invalid',
  'path-outside-environment',
  'tool-lacks-right',
  'caller-lacks-right',
  'not-found',
  'too-large'
])
const VERBS = new Set(['read', 'write'])
const ACTIONS = new Set(['read-text'])
const MAX_BYTES = 256 * 1024

/** `read:.scratch/x` → { verb, scope } mit normalisiertem, relativem Bereich; sonst undefined. */
export function parseRight(text) {
  if (typeof text !== 'string') return undefined
  const at = text.indexOf(':')
  const verb = text.slice(0, at)
  const raw = text.slice(at + 1).replaceAll('\\', '/')
  if (at < 1 || !VERBS.has(verb) || raw.startsWith('/') || /^[a-z]:/i.test(raw)) return undefined
  const parts = raw.split('/').filter((part) => part && part !== '.')
  if (parts.includes('..')) return undefined
  return { verb, scope: parts.join('/') }
}

const within = (path, scope) => scope === '' || path === scope || path.startsWith(scope + '/')

/** Wirksames Recht = Schnittmenge: je Paar gleichen Verbs der engere Bereich, wenn einer im anderen liegt. */
export function intersectRights(toolRights, callerRights) {
  const tool = toolRights.map(parseRight).filter(Boolean)
  const caller = callerRights.map(parseRight).filter(Boolean)
  const out = new Set()
  for (const t of tool)
    for (const c of caller) {
      if (t.verb !== c.verb) continue
      if (within(t.scope, c.scope)) out.add(`${t.verb}:${t.scope}`)
      else if (within(c.scope, t.scope)) out.add(`${c.verb}:${c.scope}`)
    }
  return [...out]
}

const covered = (rights, verb, path) =>
  rights.map(parseRight).some((right) => right && right.verb === verb && within(path, right.scope))

/** Liest die Werkzeugdefinitionen (Daten, kein Code); ungültige fallen weg. */
export function loadTools(folder) {
  const tools = new Map()
  for (const name of readdirSync(folder).filter((file) => file.endsWith('.json'))) {
    let tool
    try {
      tool = JSON.parse(readFileSync(join(folder, name), 'utf8'))
    } catch {
      continue
    }
    const valid =
      tool &&
      typeof tool.name === 'string' &&
      /^[a-z0-9_]{1,48}$/.test(tool.name) &&
      Array.isArray(tool.rights) &&
      tool.rights.every((right) => parseRight(right)) &&
      tool.action &&
      ACTIONS.has(tool.action.kind)
    if (valid) tools.set(tool.name, tool)
  }
  return tools
}

/** Der Pfad im Projektordner als `a/b/c`, nach Auflösen von `..` und Links; sonst undefined. */
async function environmentPath(root, input) {
  if (typeof input !== 'string' || input === '' || isAbsolute(input) || /^[a-z]:/i.test(input)) return undefined
  const realRoot = await realpath(root)
  const lexical = resolve(realRoot, input)
  const real = await realpath(lexical).catch(() => lexical)
  const rel = relative(realRoot, real)
  if (rel === '' || rel.startsWith('..') || isAbsolute(rel)) return undefined
  return { full: real, rel: rel.split(sep).join('/') }
}

/** Prüft einen Aufruf gegen Werkzeug und Aufrufer und führt ihn aus. */
export async function decide(root, tools, callerRights, name, input) {
  const tool = tools.get(name)
  if (!tool) return { reason: 'tool-unknown', effective: [] }
  const effective = intersectRights(tool.rights, callerRights)
  const keys = input && typeof input === 'object' ? Object.keys(input) : []
  if (keys.length !== 1 || typeof input.path !== 'string') return { reason: 'input-invalid', effective }
  const path = await environmentPath(root, input.path)
  if (!path) return { reason: 'path-outside-environment', effective }
  if (!covered(effective, 'read', path.rel)) {
    const reason = covered(tool.rights, 'read', path.rel) ? 'caller-lacks-right' : 'tool-lacks-right'
    return { reason, effective, path: path.rel }
  }
  const info = await stat(path.full).catch(() => undefined)
  if (!info?.isFile()) return { reason: 'not-found', effective, path: path.rel }
  if (info.size > MAX_BYTES) return { reason: 'too-large', effective, path: path.rel }
  return { ok: true, effective, path: path.rel, result: { path: path.rel, text: await readFile(path.full, 'utf8') } }
}

/** Startet das Gateway an einer Pipe (Windows) oder einem Socket; `mint` gibt je Aufrufer ein Einmal-Token. */
export async function startGateway({ root, toolsFolder, logFile }) {
  const tools = loadTools(toolsFolder)
  const tokens = new Map()
  // Der Temp-Pfad der Umgebung steht im Protokoll als <env>.
  const log = (entry) =>
    logFile &&
    appendFileSync(logFile, JSON.stringify({ at: new Date().toISOString(), ...entry }).replaceAll(JSON.stringify(root).slice(1, -1), '<env>') + '\n')
  const sockets = new Set()

  const server = createServer((socket) => {
    sockets.add(socket)
    socket.on('close', () => sockets.delete(socket))
    socket.on('error', () => {})
    socket.setEncoding('utf8')
    let bound
    let buffer = ''
    let queue = Promise.resolve()
    const answer = async (message) => {
      if (message?.op === 'redeem') {
        const grant = tokens.get(message.token)
        if (!grant || grant.used) {
          log({ op: 'redeem', outcome: 'refused', reason: 'token-invalid' })
          return { id: message.id, reason: 'token-invalid' }
        }
        grant.used = true
        bound = grant
        log({ op: 'redeem', caller: grant.label, callerRights: grant.rights, pid: message.pid, ppid: message.ppid, cwd: message.cwd })
        return { id: message.id, result: { ok: true } }
      }
      if (!bound) return { id: message?.id ?? null, reason: 'token-missing' }
      if (message.op === 'list') {
        const visible = [...tools.values()].filter((tool) => intersectRights(tool.rights, bound.rights).length > 0)
        log({ op: 'list', caller: bound.label, tools: visible.map((tool) => tool.name) })
        return {
          id: message.id,
          result: visible.map(({ name, description, inputSchema }) => ({ name, description, inputSchema }))
        }
      }
      if (message.op === 'call') {
        const decision = await decide(root, tools, bound.rights, message.tool, message.input)
        log({
          op: 'call',
          caller: bound.label,
          tool: message.tool,
          input: message.input,
          toolRights: tools.get(message.tool)?.rights ?? [],
          callerRights: bound.rights,
          effective: decision.effective,
          outcome: decision.ok ? 'allowed' : 'refused',
          ...(decision.ok ? {} : { reason: decision.reason })
        })
        return decision.ok ? { id: message.id, result: decision.result } : { id: message.id, reason: decision.reason }
      }
      return { id: message.id ?? null, reason: 'input-invalid' }
    }
    socket.on('data', (chunk) => {
      buffer += chunk
      for (let at = buffer.indexOf('\n'); at >= 0; at = buffer.indexOf('\n')) {
        const line = buffer.slice(0, at)
        buffer = buffer.slice(at + 1)
        let message
        try {
          message = JSON.parse(line)
        } catch {
          message = undefined
        }
        queue = queue.then(() => answer(message)).then((reply) => socket.write(JSON.stringify(reply) + '\n'))
      }
    })
  })

  const address =
    process.platform === 'win32'
      ? `\\\\.\\pipe\\minimap-spike-${randomUUID()}`
      : join(tmpdir(), `minimap-spike-${randomUUID().slice(0, 8)}.sock`)
  await new Promise((done, fail) => server.once('error', fail).listen(address, done))
  log({ op: 'start', root, tools: [...tools.keys()] })

  return {
    address,
    tools,
    /** Ein Einmal-Token mit den Rechten des Aufrufers, wie es der Hauptprozess beim Start einer Session ausgäbe. */
    mint(label, rights) {
      const token = randomBytes(32).toString('base64url')
      tokens.set(token, { label, rights, used: false })
      return token
    },
    dispose() {
      for (const socket of sockets) socket.destroy()
      server.close()
    }
  }
}
