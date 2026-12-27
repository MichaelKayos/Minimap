import { inboxPublicKeyEncoding } from './inbox-key-format'
import { platform } from '../platform'
import {
  createHash,
  createHmac,
  generateKeyPairSync,
  randomBytes,
  randomUUID,
  sign,
  verify,
  timingSafeEqual
} from 'node:crypto'
import { createConnection, createServer, type Socket } from 'node:net'
import { once } from 'node:events'
import * as v from 'valibot'
import type {
  InboxConnection,
  InboxHandler,
  InboxIdentity,
  InboxLease,
  InboxOrigin,
  InboxResult
} from '../../ports/inbox-host'
import { isRecord } from '../../../shared/util/as-object'
import { parsedJson } from '../../../shared/workflow/repo-config'

const refused = { reason: 'unavailable' } as const
const maxBytes = 1_048_576
const nonce = () => randomBytes(32).toString('hex')
const hex = v.pipe(v.string(), v.regex(/^[0-9a-f]{64}$/))
const proof = v.strictObject({
  ephemeral: v.boolean(),
  managed: v.boolean(),
  origin: v.optional(v.literal('http')),
  key: v.pipe(v.string(), v.maxLength(128)),
  signature: v.pipe(v.string(), v.maxLength(120)),
  mac: hex
})
type Transfer = (candidate: string) => Promise<boolean>
const handover = v.strictObject({ candidate: v.pipe(v.string(), v.maxLength(512)), mac: hex })
const greeting = v.strictObject({ nonce: hex, mac: hex })
const frame = v.strictObject({ payload: v.string(), mac: hex })

export function newInboxIdentity(): InboxIdentity {
  const pair = generateKeyPairSync('ed25519')
  return {
    publicKey: pair.publicKey.export(inboxPublicKeyEncoding).toString('base64'),
    sign: (challenge) => sign(null, Buffer.from(challenge), pair.privateKey).toString('base64')
  }
}

// Die Herkunft (mcp-server/05) steht nur in Signatur und MAC, wenn es eine gibt: Ein stdio-Client ohne sie
// unterschreibt dieselben Zeichen wie bisher.
function flags(ephemeral: boolean, managed: boolean, origin: InboxOrigin | undefined) {
  return String(ephemeral) + ':' + String(managed) + (origin === undefined ? '' : ':' + origin)
}

// Jede Richtung trägt eine eigene laufende Nummer, damit eine Antwort weder als
// zweiter Auftrag noch auf einer anderen Verbindung wiederholt werden kann.
function mac(secret: string, ...parts: string[]) {
  return createHmac('sha256', secret).update(JSON.stringify(parts)).digest('hex')
}
function same(a: string, b: string) {
  return timingSafeEqual(Buffer.from(a), Buffer.from(b))
}
async function* lines(socket: Socket) {
  socket.setTimeout(15000, () => socket.destroy())
  socket.setEncoding('utf8')
  let rest = ''
  for await (const part of socket) {
    rest += String(part)
    for (let at = rest.indexOf('\n'); at >= 0; at = rest.indexOf('\n')) {
      const line = rest.slice(0, at)
      if (Buffer.byteLength(line) + 1 > maxBytes) return
      rest = rest.slice(at + 1)
      yield line
    }
    if (Buffer.byteLength(rest) > maxBytes) return
  }
}

type Lines = ReturnType<typeof lines>
async function next<T extends v.GenericSchema>(source: Lines, schema: T) {
  const line = await source.next()
  if (line.done) return
  const decoded = v.safeParse(schema, parsedJson(line.value))
  if (decoded.success) return decoded.output
}
function send(socket: Socket, value: unknown) {
  const line = JSON.stringify(value) + '\n'
  if (Buffer.byteLength(line) > maxBytes) return false
  socket.write(line)
  return true
}
function writeFrame(socket: Socket, secret: string, context: string, value: unknown) {
  const payload = JSON.stringify(value)
  return send(socket, { payload, mac: mac(secret, context, payload) })
}
async function readFrame(source: Lines, secret: string, context: string) {
  const packet = await next(source, frame)
  if (!packet || !same(packet.mac, mac(secret, context, packet.payload))) return
  return { value: parsedJson(packet.payload) }
}

async function openChannel(path: string, secret: string) {
  const socket = createConnection(path)
  socket.on('error', () => socket.destroy())
  try {
    const input = lines(socket)
    const server = await next(input, greeting)
    if (server && same(server.mac, mac(secret, 'server', server.nonce)))
      return { socket, input, challenge: server.nonce }
  } catch {
    /* Auch ein abgebrochener Handschlag schließt den Kanal. */
  }
  socket.destroy()
}

// Der Besitzwechsel liegt außerhalb der MCP-Nutzdaten. Nur der lokale
// Adapter kennt das Generationsgeheimnis für diesen separaten Handschlag.
export async function requestTransfer(path: string, secret: string, candidate: string) {
  const channel = await openChannel(path, secret)
  if (!channel) return false
  const { socket, input, challenge } = channel
  try {
    send(socket, { candidate, mac: mac(secret, 'transfer', challenge, candidate) })
    const receipt = await next(input, hex)
    return !!receipt && same(receipt, mac(secret, 'transferred', challenge, candidate))
  } catch {
    return false
  } finally {
    socket.destroy()
  }
}

// Der Schlüssel des Clients, wenn MAC und Signatur über Challenge, Kennzeichen und Herkunft stimmen.
function provenKey(answer: v.InferOutput<typeof proof>, secret: string, challenge: string) {
  const marks = flags(answer.ephemeral, answer.managed, answer.origin)
  if (!same(answer.mac, mac(secret, 'client', challenge, answer.key, marks))) return
  const key = Buffer.from(answer.key, 'base64')
  const signature = Buffer.from(answer.signature, 'base64')
  if (verify(null, Buffer.from(challenge + ':' + marks), { key, ...inboxPublicKeyEncoding }, signature)) return key
}

async function authenticate(socket: Socket, secret: string, transfer?: Transfer) {
  const input = lines(socket)
  const challenge = nonce()
  send(socket, { nonce: challenge, mac: mac(secret, 'server', challenge) })
  const answer = await next(input, v.union([proof, handover]))
  if (answer && 'candidate' in answer) {
    const { candidate } = answer
    if (transfer && same(answer.mac, mac(secret, 'transfer', challenge, candidate)) && (await transfer(candidate)))
      send(socket, mac(secret, 'transferred', challenge, candidate))
    return
  }
  if (!answer) return
  const key = provenKey(answer, secret, challenge)
  if (!key) return
  const connection = new AbortController()
  socket.once('close', () => connection.abort())
  socket.once('end', () => connection.abort())
  const peer = {
    signal: connection.signal,
    ephemeral: answer.ephemeral,
    managed: answer.managed,
    ...(answer.origin && { origin: answer.origin }),
    principalId: createHash('sha256').update(key).digest('hex'),
    connectionId: randomUUID()
  }
  send(socket, mac(secret, 'ready', challenge))
  socket.setTimeout(0)
  return { peer, input, challenge }
}

async function serve(socket: Socket, secret: string, receive: InboxHandler, transfer?: Transfer) {
  const established = await authenticate(socket, secret, transfer)
  if (!established) return
  const { peer, input, challenge } = established
  let waiting = false
  let response = 0
  function reply(request: number, value: unknown) {
    if (!socket.destroyed && !writeFrame(socket, secret, challenge + ':reply:' + response++, { request, value }))
      socket.destroy()
  }
  // Ein einziges begrenztes Warten darf neben den weiterhin geordneten Befehlen laufen.
  for (let seq = 0; !socket.destroyed; seq++) {
    const request = await readFrame(input, secret, challenge + ':request:' + seq)
    if (!request) return
    if (isRecord(request.value) && request.value['name'] === 'wait_for_reply') {
      if (waiting) {
        reply(seq, { reason: 'busy' })
        continue
      }
      waiting = true
      void receive(peer, request.value)
        .catch(() => refused)
        .then((result) => {
          waiting = false
          reply(seq, result)
        })
    } else reply(seq, await receive(peer, request.value))
  }
}

const responseSchema = v.strictObject({
  request: v.pipe(v.number(), v.safeInteger(), v.minValue(0)),
  value: v.unknown()
})
function connection(socket: Socket, input: Lines, secret: string, challenge: string): InboxConnection {
  let seq = 0
  const pending = new Map<number, (value: unknown) => void>()
  function close() {
    socket.destroy()
    for (const resolve of pending.values()) resolve(refused)
    pending.clear()
  }
  // MAC und laufende Nummer schützen die Zustellreihenfolge. Die signierte
  // Anfragenummer ordnet eine spätere Antwort dem richtigen Aufrufer zu.
  async function replies() {
    for (let n = 0; !socket.destroyed; n++) {
      const frame = await readFrame(input, secret, challenge + ':reply:' + n)
      const parsed = v.safeParse(responseSchema, frame?.value)
      if (!parsed.success) return
      const { request, value } = parsed.output
      const resolve = pending.get(request)
      if (!resolve) return
      pending.delete(request)
      if (!pending.size) socket.setTimeout(0)
      resolve(value)
    }
  }
  void replies().then(close, close)
  return {
    async request(value) {
      if (socket.destroyed) return refused
      if (pending.size >= 16) return { reason: 'busy' }
      const current = seq++
      return new Promise<unknown>((resolve) => {
        pending.set(current, resolve)
        socket.setTimeout(30000)
        if (!writeFrame(socket, secret, challenge + ':request:' + current, value)) close()
      })
    },
    close
  }
}

async function dial(path: string, secret: string, identity: InboxIdentity): Promise<InboxResult<InboxConnection>> {
  const channel = await openChannel(path, secret)
  if (!channel) return refused
  const { socket, input, challenge } = channel
  try {
    const key = identity.publicKey
    const ephemeral = identity.ephemeral ?? false
    const managed = identity.managed ?? false
    const { origin } = identity
    const marks = flags(ephemeral, managed, origin)
    send(socket, {
      key,
      ephemeral,
      managed,
      ...(origin && { origin }),
      signature: identity.sign(challenge + ':' + marks),
      mac: mac(secret, 'client', challenge, key, marks)
    })
    const ready = await next(input, hex)
    if (ready && same(ready, mac(secret, 'ready', challenge))) {
      socket.setTimeout(0)
      return { value: connection(socket, input, secret, challenge) }
    }
  } catch {
    /* Kanalaufbau fehlgeschlagen. */
  }
  socket.destroy()
  return refused
}

export function endpoint(id: string) {
  // Auf Unix können Desktop und stdio verschiedene TMPDIR-Werte haben.
  // Der kurze Pfad bleibt pro Besitzer zufällig, die Verbindung authentifiziert.
  const name = 'minimap-' + id
  return platform.id === 'win32' ? '\\\\.\\pipe\\' + name : '/tmp/' + name
}

export async function listen(path: string, secret: string, receive: InboxHandler, transfer?: Transfer) {
  const sockets = new Set<Socket>()
  const server = createServer((socket) => {
    sockets.add(socket)
    socket.on('close', () => sockets.delete(socket))
    socket.on('error', () => socket.destroy())
    void serve(socket, secret, receive, transfer)
      .catch(() => undefined)
      .finally(() => socket.destroy())
  })
  server.maxConnections = 64
  server.listen(path)
  await once(server, 'listening')
  server.on('error', () => server.close())
  return () =>
    new Promise<void>((resolve) => {
      for (const socket of sockets) socket.destroy()
      server.close(() => resolve())
    })
}

export function lease(path: string, secret: string, close?: () => Promise<void>): InboxLease {
  return {
    owner: !!close,
    connect: (identity = newInboxIdentity()) => dial(path, secret, identity),
    dispose: close ?? (async () => {})
  }
}
