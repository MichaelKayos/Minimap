// Winziger MCP-Server über stdio, nur für die Machbarkeitsprobe.
import { createInterface } from 'node:readline'
import { appendFileSync } from 'node:fs'
const log = process.env.PROBE_LOG
if (log) appendFileSync(log, JSON.stringify({ pid: process.pid, cwd: process.cwd(), at: Date.now() }) + '\n')
const send = (m) => process.stdout.write(JSON.stringify(m) + '\n')
createInterface({ input: process.stdin }).on('line', (line) => {
  const m = JSON.parse(line)
  if (m.method === 'initialize')
    send({ id: m.id, jsonrpc: '2.0', result: { protocolVersion: m.params.protocolVersion, capabilities: { tools: {} }, serverInfo: { name: 'echo', version: '1' } } })
  else if (m.method === 'tools/list')
    send({ id: m.id, jsonrpc: '2.0', result: { tools: [{ name: 'ping', description: 'ping', inputSchema: { type: 'object', properties: {} } }] } })
  else if (m.method === 'tools/call')
    send({ id: m.id, jsonrpc: '2.0', result: { content: [{ type: 'text', text: JSON.stringify({ pong: true, cwd: process.cwd(), tokenSeen: !!process.env.PROBE_TOKEN }) }] } })
  else if (m.id !== undefined) send({ id: m.id, jsonrpc: '2.0', result: {} })
})
