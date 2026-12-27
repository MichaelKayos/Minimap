// Ein nachgebauter Agent, der MCP-Werkzeuge aufruft (agent-driven-interactions/63, docs/electron-testing.md): Das
// nachgebaute `claude --bg` (tests/fakes/platform.ts) startet ihn, wenn der Test es mit `mcp-agent.json` verlangt. Er
// startet die Server aus der Datei für `--mcp-config` wie Claude Code (Befehl, Argumente, Variablen, Arbeitsordner der
// Session), spricht MCP über stdio und spielt die Aufrufe ab, die der Test an `calls.jsonl` anhängt, einen nach dem
// anderen. Jede Antwort steht danach als Zeile in `answers.jsonl`. Er endet, wenn die App endet (stdin zu), mit
// `claude stop` oder mit der Datei `stop` im Ordner. Aufruf: <Ordner für Aufrufe> <Angabe für --mcp-config> …, jede
// Angabe eine Datei oder JSON wie bei Claude Code; die Server aller Angaben laufen nebeneinander.
const { spawn } = require('node:child_process')
const { appendFileSync, existsSync, readFileSync, writeFileSync } = require('node:fs')
const { join } = require('node:path')

const [folder, ...configs] = process.argv.slice(2)
const callsFile = join(folder, 'calls.jsonl')
const answersFile = join(folder, 'answers.jsonl')
/** So lange wartet der Spieler auf eine Antwort eines Servers. */
const REQUEST_TIMEOUT_MS = 30_000
const log = (line) => appendFileSync(join(folder, 'agent.log'), `${new Date().toISOString()} ${line}\n`)

/** Ein MCP-Server aus der Datei, mit Anfragen nach Nummer. */
function startServer(name, spec) {
  const child = spawn(spec.command, spec.args ?? [], {
    cwd: process.cwd(),
    env: { ...process.env, ...spec.env },
    stdio: ['pipe', 'pipe', 'pipe'],
    windowsHide: true
  })
  const waiting = new Map()
  let buffer = ''
  let next = 0
  child.stdout.setEncoding('utf8')
  child.stdout.on('data', (chunk) => {
    buffer += chunk
    for (let at = buffer.indexOf('\n'); at >= 0; at = buffer.indexOf('\n')) {
      const line = buffer.slice(0, at).trim()
      buffer = buffer.slice(at + 1)
      if (!line) continue
      let message
      try {
        message = JSON.parse(line)
      } catch {
        log(`${name}: keine JSON-Zeile: ${line.slice(0, 200)}`)
        continue
      }
      const done = waiting.get(message.id)
      if (done) {
        waiting.delete(message.id)
        done(message)
      }
    }
  })
  child.stderr.setEncoding('utf8')
  child.stderr.on('data', (chunk) => log(`${name} stderr: ${chunk.trim().slice(0, 500)}`))
  child.on('exit', (code) => {
    log(`${name} beendet: ${code}`)
    for (const done of waiting.values()) done({ error: { message: 'server-exited' } })
    waiting.clear()
  })
  const send = (message) => child.stdin.write(`${JSON.stringify(message)}\n`)
  // Ein Server, der schweigt, wird zur Antwort mit Grund statt zur stummen Zeitgrenze der Journey.
  const request = (method, params) =>
    new Promise((resolve) => {
      const id = ++next
      const timer = setTimeout(() => {
        waiting.delete(id)
        log(`${name}: keine Antwort auf ${method}`)
        resolve({ error: { message: `timeout: ${method}` } })
      }, REQUEST_TIMEOUT_MS)
      waiting.set(id, (message) => {
        clearTimeout(timer)
        resolve(message)
      })
      send({ jsonrpc: '2.0', id, method, params })
    })
  return { name, child, send, request }
}

/**
 * Der Wert einer Antwort: `minimap` antwortet mit der Hülle der Agenten-API in `structuredContent` (`result`, bei einer
 * Ablehnung die Hülle mit `reason`), andere Server mit einem JSON-Text.
 */
function readValue(result) {
  const envelope = result?.structuredContent
  if (envelope?.apiVersion) return envelope.ok ? envelope.result : envelope
  const text = result?.content?.[0]?.text
  try {
    return text === undefined ? undefined : JSON.parse(text)
  } catch {
    return text
  }
}

async function main() {
  const specs = configs.flatMap((given) => {
    const config = JSON.parse(given.trim().startsWith('{') ? given : readFileSync(given, 'utf8'))
    return Object.entries(config.mcpServers ?? {})
  })
  const servers = new Map()
  for (const [name, spec] of specs) {
    const server = startServer(name, spec)
    const init = await server.request('initialize', {
      protocolVersion: '2025-06-18',
      capabilities: {},
      clientInfo: { name: 'fake-claude', version: '1.0.0' }
    })
    server.send({ jsonrpc: '2.0', method: 'notifications/initialized' })
    const tools = await server.request('tools/list', {})
    log(`${name} bereit: ${init.error ? JSON.stringify(init.error) : 'ok'}`)
    servers.set(name, { server, tools: (tools.result?.tools ?? []).map((tool) => tool.name) })
  }
  writeFileSync(
    join(folder, 'ready.json'),
    JSON.stringify(Object.fromEntries([...servers].map(([name, { tools }]) => [name, tools])))
  )

  let done = 0
  let busy = false
  async function play() {
    if (busy) return
    busy = true
    try {
      const lines = existsSync(callsFile) ? readFileSync(callsFile, 'utf8').split('\n').filter(Boolean) : []
      for (; done < lines.length; done++) {
        const call = JSON.parse(lines[done])
        const entry = servers.get(call.server)
        const reply = entry
          ? await entry.server.request('tools/call', { name: call.tool, arguments: call.input ?? {} })
          : { error: { message: 'unknown-server' } }
        // Ohne Antwort des Servers (Zeitgrenze, unbekannter Name) gilt der Aufruf als abgewiesen.
        const isError = !!reply.error || !!reply.result?.isError
        const answer = { index: done, tool: call.tool, isError, value: readValue(reply.result), error: reply.error }
        appendFileSync(answersFile, `${JSON.stringify(answer)}\n`)
      }
    } finally {
      busy = false
    }
  }

  const end = () => {
    for (const { server } of servers.values()) server.child.kill()
    process.exit(0)
  }
  process.stdin.on('end', end)
  process.stdin.resume()
  setInterval(() => {
    if (existsSync(join(folder, 'stop'))) end()
    void play()
  }, 100)
}

main().catch((error) => {
  log(`gescheitert: ${error?.stack ?? error}`)
  process.exit(1)
})
