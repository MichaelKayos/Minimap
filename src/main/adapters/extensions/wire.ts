import { spawn } from 'node:child_process'
import { request } from 'node:http'
import { StringDecoder } from 'node:string_decoder'
import { parsedJson } from '../../../shared/workflow/repo-config'
import { isRecord } from '../../../shared/util/as-object'

export interface Wire {
  exchange(id: number | null, method: string, params?: object, version?: string): Promise<unknown>
  close(): void
}

const limit = 1024 * 1024
function message(id: number | null, method: string, params?: object) {
  return JSON.stringify({ jsonrpc: '2.0', ...(id === null ? {} : { id }), method, params })
}
function reply(line: string, id: number) {
  const item = parsedJson(line)
  if (!isRecord(item) || item['jsonrpc'] !== '2.0') return
  if (!Object.hasOwn(item, 'id') && typeof item['method'] === 'string') return 'notice'
  if (item['id'] !== id || item['error'] !== undefined || !isRecord(item['result'])) return
  return item['result']
}

type Pending = { id: number; finish: (value?: unknown) => void }
export function localProcess(executable: string, args: string[], cwd: string, signal: AbortSignal): Wire {
  const env = {
    PATH: process.env['PATH'],
    SystemRoot: process.env['SystemRoot'],
    TEMP: process.env['TEMP'],
    TMP: process.env['TMP']
  }
  const child = spawn(executable, args, {
    cwd,
    env,
    windowsHide: true,
    shell: false,
    stdio: ['pipe', 'pipe', 'ignore']
  })
  let closed = false
  let pending: Pending | undefined
  let buffer = ''
  let received = 0
  function close() {
    if (closed) return
    closed = true
    signal.removeEventListener('abort', close)
    pending?.finish()
    pending = undefined
    child.stdin.destroy()
    child.stdout.destroy()
    child.kill('SIGKILL')
  }
  child.once('error', close)
  child.once('close', close)
  child.stdin.once('error', close)
  child.stdout.once('error', close)
  signal.addEventListener('abort', close, { once: true })
  child.stdout.setEncoding('utf8').on('data', (text: string) => {
    received += text.length
    if (received > limit) return close()
    const lines = (buffer + text).split('\n')
    buffer = lines.pop() ?? ''
    for (const line of lines) {
      if (!line.trim()) continue
      const value = reply(line, pending?.id ?? -1)
      if (value === 'notice') continue
      if (!value || !pending) return close()
      pending.finish(value)
      pending = undefined
    }
  })
  return {
    close,
    async exchange(id, method, params) {
      if (closed || signal.aborted || pending) return
      const response =
        id === null
          ? true
          : new Promise<unknown>((finish) => {
              pending = { id, finish }
            })
      child.stdin.write(message(id, method, params) + '\n')
      return response
    }
  }
}

function eventData(block: string) {
  return block
    .split('\n')
    .filter((line) => line.startsWith('data:'))
    .map((line) => line.slice(5).trimStart())
    .join('\n')
}
// SSE endet nicht zwingend nach der Antwort. Sobald die passende Kennung
// eintrifft, schließen wir die Verbindung ohne Weiterleitung oder Wiederholung.
function receive(res: import('node:http').IncomingMessage, id: number, done: (value?: unknown) => void) {
  let bytes = 0
  let buffer = ''
  const decoder = new StringDecoder('utf8')
  const type = res.headers['content-type']?.split(';')[0]?.trim()
  if (type !== 'application/json' && type !== 'text/event-stream') return done()
  res.on('data', (chunk: Buffer) => {
    bytes += chunk.length
    if (bytes > limit) return done()
    buffer += decoder.write(chunk)
    if (type !== 'text/event-stream') return
    const blocks = buffer.replaceAll('\r\n', '\n').split('\n\n')
    buffer = blocks.pop() ?? ''
    for (const block of blocks) {
      const data = eventData(block)
      if (!data) continue
      const result = reply(data, id)
      if (result !== 'notice') return done(result)
    }
  })
  res.once('end', () => done(type === 'application/json' ? reply(buffer + decoder.end(), id) : undefined))
}

export function loopbackHttp(url: string, signal: AbortSignal): Wire {
  const endpoint = new URL(url)
  let session: string | undefined
  return {
    close() {
      session = undefined
    },
    exchange(id, method, params, version) {
      return new Promise<unknown>((resolve) => {
        const body = message(id, method, params)
        const headers = {
          Host: endpoint.host,
          Accept: 'application/json, text/event-stream',
          'Content-Type': 'application/json',
          'Content-Length': Buffer.byteLength(body),
          ...(session ? { 'Mcp-Session-Id': session } : {}),
          ...(version ? { 'MCP-Protocol-Version': version } : {})
        }
        const req = request({
          hostname: endpoint.hostname === '[::1]' ? '::1' : '127.0.0.1',
          port: Number(endpoint.port) || 80,
          path: endpoint.pathname,
          method: 'POST',
          agent: false,
          signal,
          headers
        })
        req.once('error', () => resolve(undefined))
        req.once('response', (res) => {
          const done = (value?: unknown) => {
            resolve(value)
            res.destroy()
          }
          res.once('error', () => done())
          if (id === null) return done(res.statusCode === 202 || res.statusCode === 200)
          if (res.statusCode !== 200) return done()
          const key = res.headers['mcp-session-id']
          if (key !== undefined) {
            if (typeof key !== 'string' || !/^[\x21-\x7E]{1,256}$/.test(key) || (session && session !== key))
              return done()
            session = key
          }
          receive(res, id, done)
        })
        req.end(body)
      })
    }
  }
}
