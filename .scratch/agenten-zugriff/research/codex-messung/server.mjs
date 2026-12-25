// Probe-MCP-Server Ã¼ber stdio (rohes JSON-RPC, ohne SDK) fÃ¼r die Messung von Codex.
import { createInterface } from 'node:readline'
import { appendFileSync } from 'node:fs'
import { deflateSync } from 'node:zlib'

const LOG = process.argv[2]
const log = (line) => LOG && appendFileSync(LOG, new Date().toISOString() + ' ' + line + '\n')

function crc32(buf) {
  let c, crc = 0xffffffff
  for (let n = 0; n < buf.length; n++) {
    c = (crc ^ buf[n]) & 0xff
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1
    crc = (crc >>> 8) ^ c
  }
  return (crc ^ 0xffffffff) >>> 0
}
function chunk(type, data) {
  const len = Buffer.alloc(4); len.writeUInt32BE(data.length)
  const td = Buffer.concat([Buffer.from(type), data])
  const crc = Buffer.alloc(4); crc.writeUInt32BE(crc32(td))
  return Buffer.concat([len, td, crc])
}
/** 64Ã—64 PNG: linke HÃ¤lfte rot, rechte HÃ¤lfte blau, damit das Modell es beschreiben kann. */
function png() {
  const [w, h] = (process.argv[3] ?? '64x64').split('x').map(Number)
  const raw = Buffer.alloc((w * 3 + 1) * h)
  for (let y = 0; y < h; y++) {
    raw[y * (w * 3 + 1)] = 0
    for (let x = 0; x < w; x++) {
      const o = y * (w * 3 + 1) + 1 + x * 3
      if (x < w / 2) { raw[o] = 255 } else { raw[o + 2] = 255 }
    }
  }
  const ihdr = Buffer.alloc(13)
  ihdr.writeUInt32BE(w, 0); ihdr.writeUInt32BE(h, 4); ihdr[8] = 8; ihdr[9] = 2
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ihdr), chunk('IDAT', deflateSync(raw)), chunk('IEND', Buffer.alloc(0))])
}

const tools = [
  {
    name: 'probe_read',
    description: 'Returns a small picture of the current view. Read-only.',
    inputSchema: { type: 'object', properties: {} },
    annotations: { readOnlyHint: true, destructiveHint: false, openWorldHint: false }
  },
  {
    name: 'probe_write',
    description: 'Pretends to change something. Not read-only.',
    inputSchema: { type: 'object', properties: {} },
    annotations: { readOnlyHint: false, destructiveHint: true }
  },
  // Wie `open_view` und die übrigen Aktionen zum Zeigen (agenten-zugriff/10): ohne `readOnlyHint`.
  {
    name: 'probe_navigate',
    description: 'Shows a view to the user. Changes no data.',
    inputSchema: { type: 'object', properties: {} },
    annotations: { destructiveHint: false, idempotentHint: true, openWorldHint: false }
  }
]

const send = (msg) => process.stdout.write(JSON.stringify(msg) + '\n')
log('start token=' + (process.env.MINIMAP_AGENT_TOKEN ? `present(len ${process.env.MINIMAP_AGENT_TOKEN.length})` : 'absent') + ' door=' + (process.env.MINIMAP_AGENT_DOOR ? 'present' : 'absent'))
createInterface({ input: process.stdin }).on('line', (line) => {
  let msg
  try { msg = JSON.parse(line) } catch { return }
  log('<- ' + msg.method)
  if (msg.method === 'initialize') {
    send({ jsonrpc: '2.0', id: msg.id, result: { protocolVersion: msg.params?.protocolVersion ?? '2025-06-18', capabilities: { tools: {} }, serverInfo: { name: 'probe', version: '1.0.0' } } })
  } else if (msg.method === 'tools/list') {
    send({ jsonrpc: '2.0', id: msg.id, result: { tools } })
  } else if (msg.method === 'tools/call') {
    const name = msg.params?.name
    log('call ' + name)
    const tokenState = process.env.MINIMAP_AGENT_TOKEN ? 'token present' : 'token absent'
    const content = name === 'probe_read'
      ? [{ type: 'text', text: `Picture attached (${tokenState}).` }, { type: 'image', data: png().toString('base64'), mimeType: 'image/png' }]
      : [{ type: 'text', text: `Changed nothing (${tokenState}).` }]
    send({ jsonrpc: '2.0', id: msg.id, result: { content } })
  } else if (msg.id !== undefined) {
    send({ jsonrpc: '2.0', id: msg.id, result: {} })
  }
})
