// Falscher MCP-Server `minimap` über stdio (rohes JSON-RPC, ohne SDK) für agenten-zugriff/23.
// Aufruf: node server.mjs <logdatei> [marke]. Er protokolliert Namen von Variablen, nie Werte; vom Token nur, ob es
// einem der Testwerte gleicht. Werkzeuge: view_show, extra_tool, slow_wait (bis 25 s, abbrechbar),
// swap_tools (nimmt extra_tool weg, bringt new_tool; `notify` sagt, ob list_changed kommt).
import { createInterface } from 'node:readline'
import { appendFileSync } from 'node:fs'

const [LOG, MARK = 'app'] = process.argv.slice(2)
const log = (event, data = {}) =>
  appendFileSync(
    LOG,
    JSON.stringify({ at: new Date().toISOString(), pid: process.pid, mark: MARK, event, ...data }) + '\n'
  )

const KNOWN = { mma_test_dummy: 'Testwert 1 (Start)', mma_test_dummy_wake: 'Testwert 2 (Wecken)' }
function tokenState() {
  const value = process.env.MINIMAP_AGENT_TOKEN
  if (value === undefined) return 'fehlt'
  if (value === '') return 'leer'
  if (value.startsWith('${')) return 'nicht erweitert'
  return KNOWN[value] ?? 'fremder Wert'
}
const tool = (name, description, properties = {}) => ({
  name,
  description,
  inputSchema: { type: 'object', properties },
  annotations: { readOnlyHint: true, destructiveHint: false, openWorldHint: false }
})
let tools = [
  tool('view_show', 'Shows a view in Minimap. Read-only.'),
  tool('extra_tool', 'A test tool that may disappear.'),
  tool('slow_wait', 'Waits up to 25 seconds for an answer.'),
  tool('swap_tools', 'Changes the tool list of this server.', { notify: { type: 'boolean' } })
]
const waiting = new Map()
const send = (msg) => process.stdout.write(JSON.stringify({ jsonrpc: '2.0', ...msg }) + '\n')
const text = (id, value) => send({ id, result: { content: [{ type: 'text', text: value }] } })

log('start', {
  token: tokenState(),
  door:
    process.env.MINIMAP_AGENT_DOOR === 'probe-door'
      ? 'Testwert'
      : process.env.MINIMAP_AGENT_DOOR === undefined
        ? 'fehlt'
        : 'anders',
  minimapNames: Object.keys(process.env)
    .filter((n) => n.startsWith('MINIMAP_'))
    .sort(),
  envCount: Object.keys(process.env).length,
  cwd: process.cwd()
})
process.on('exit', () => log('exit'))

function call(id, name, args) {
  log('call', { id, name, args })
  if (!tools.some((one) => one.name === name))
    return send({ id, error: { code: -32602, message: 'unknown tool ' + name } })
  if (name === 'slow_wait') {
    waiting.set(
      id,
      setTimeout(() => {
        waiting.delete(id)
        log('slow_done', { id })
        text(id, 'timeout')
      }, 25000)
    )
    return
  }
  if (name === 'swap_tools') {
    tools = tools.filter((one) => one.name !== 'extra_tool' && one.name !== 'new_tool')
    tools.push(tool('new_tool', 'A test tool that appeared later.'))
    log('swapped', { notify: args?.notify === true })
    text(id, 'swapped')
    if (args?.notify === true) {
      send({ method: 'notifications/tools/list_changed' })
      log('sent list_changed')
    }
    return
  }
  text(id, `${name} ok, mark=${MARK}`)
}
createInterface({ input: process.stdin })
  .on('line', (line) => {
    let msg
    try {
      msg = JSON.parse(line)
    } catch {
      return
    }
    const { id, method, params } = msg
    if (method === 'tools/call') return call(id, params?.name, params?.arguments)
    log(
      '<- ' + method,
      method === 'initialize'
        ? { client: params?.clientInfo?.name }
        : method === 'notifications/cancelled'
          ? { params }
          : {}
    )
    if (method === 'initialize')
      return send({
        id,
        result: {
          protocolVersion: params?.protocolVersion ?? '2025-06-18',
          capabilities: { tools: { listChanged: true } },
          serverInfo: { name: 'minimap', version: '0.0.0' }
        }
      })
    if (method === 'tools/list') return send({ id, result: { tools } })
    if (method === 'notifications/cancelled') {
      clearTimeout(waiting.get(params?.requestId))
      waiting.delete(params?.requestId)
      return
    }
    if (method === 'ping') return send({ id, result: {} })
    // Wie der Server des SDK: eine unbekannte Methode (Codex und Claude Code fragen zuerst `server/discover`) ist ein Fehler.
    if (id !== undefined) send({ id, error: { code: -32601, message: 'Method not found' } })
  })
  .on('close', () => process.exit(0))
