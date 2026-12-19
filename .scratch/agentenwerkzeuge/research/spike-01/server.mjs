// Spike agentenwerkzeuge/01, Wegwerf-Code. Der MCP-Prozess nach dem Studio-Muster
// (src/main/adapters/studio-tool/server-run.ts): ohne eigene Rechte, liest keine
// Datei. Er löst beim Start das Token an der Pipe des Gateways ein, löscht es aus
// seiner Umgebung und reicht `tools/list` und `tools/call` weiter.
import { connect } from 'node:net'

const address = process.env.MINIMAP_SPIKE_PIPE
const token = process.env.MINIMAP_SPIKE_TOKEN
delete process.env.MINIMAP_SPIKE_TOKEN

function gatewayAt(path) {
  return new Promise((ready) => {
    const waiting = new Map()
    let next = 1
    let open = false
    let buffer = ''
    const socket = connect(path, () => {
      open = true
      const send = (message) => {
        if (!open) return Promise.resolve({ reason: 'gateway-gone' })
        const id = next++
        socket.write(JSON.stringify({ ...message, id }) + '\n')
        return new Promise((done) => waiting.set(id, done))
      }
      ready(Object.assign(send, { close: () => socket.end() }))
    })
    socket.setEncoding('utf8')
    socket.on('error', () => ready(undefined))
    socket.on('close', () => {
      open = false
      for (const done of waiting.values()) done({ reason: 'gateway-gone' })
      waiting.clear()
    })
    socket.on('data', (chunk) => {
      buffer += chunk
      for (let at = buffer.indexOf('\n'); at >= 0; at = buffer.indexOf('\n')) {
        const reply = JSON.parse(buffer.slice(0, at))
        buffer = buffer.slice(at + 1)
        waiting.get(reply.id)?.(reply)
        waiting.delete(reply.id)
      }
    })
  })
}

const send = address ? await gatewayAt(address) : undefined
const redeemed = !token
  ? { reason: 'token-missing' }
  : !send
    ? { reason: 'gateway-unreachable' }
    : await send({ op: 'redeem', token, pid: process.pid, ppid: process.ppid, cwd: process.cwd() })

const reply = (id, result) => ({ jsonrpc: '2.0', id, result })
const refused = (id, reason) => reply(id, { isError: true, content: [{ type: 'text', text: `refused: ${reason}` }] })

async function answer(message) {
  const { id, method, params } = message ?? {}
  if (typeof id !== 'string' && typeof id !== 'number') return undefined
  if (method === 'initialize')
    return reply(id, {
      protocolVersion: params?.protocolVersion ?? '2025-06-18',
      capabilities: { tools: {} },
      serverInfo: { name: 'minimap-spike-tools', version: '0.0.1' }
    })
  if (method === 'ping') return reply(id, {})
  if (method === 'tools/list') {
    if ('reason' in redeemed) return reply(id, { tools: [] })
    const listed = await send({ op: 'list' })
    return reply(id, { tools: 'reason' in listed ? [] : listed.result })
  }
  if (method === 'tools/call') {
    if ('reason' in redeemed) return refused(id, redeemed.reason)
    const done = await send({ op: 'call', tool: params?.name, input: params?.arguments ?? {} })
    if ('reason' in done) return refused(id, done.reason)
    return reply(id, { content: [{ type: 'text', text: JSON.stringify(done.result) }] })
  }
  return { jsonrpc: '2.0', id, error: { code: -32601, message: 'Method not found' } }
}

let buffer = ''
let queue = Promise.resolve()
process.stdin.setEncoding('utf8')
process.stdin.on('data', (chunk) => {
  buffer += chunk
  for (let at = buffer.indexOf('\n'); at >= 0; at = buffer.indexOf('\n')) {
    const line = buffer.slice(0, at).trim()
    buffer = buffer.slice(at + 1)
    if (!line) continue
    let message
    try {
      message = JSON.parse(line)
    } catch {
      process.stdout.write(JSON.stringify({ jsonrpc: '2.0', id: null, error: { code: -32700, message: 'Parse error' } }) + '\n')
      continue
    }
    queue = queue.then(() => answer(message)).then((out) => out && process.stdout.write(JSON.stringify(out) + '\n'))
  }
})
process.stdin.on('end', () => queue.then(() => send?.close?.()).then(() => process.exit(0)))
