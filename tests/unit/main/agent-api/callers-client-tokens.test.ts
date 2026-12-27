/** Benannte Client-Tokens (agenten-zugriff/15): anlegen, auflisten, widerrufen; gespeichert nur als Hash. */
import * as v from 'valibot'
import { describe, expect, it } from 'vitest'
import { createClientTokens } from '@src/main/agent-api'
import { clientIdSchema, type AccessHolder } from '@src/shared/agent-api/caller'
import { CLIENT_TOKEN_PATTERN } from '@src/shared/agent-api/caller-tokens'
import { absolutePath } from '@src/shared/brands'
import { memoryClientTokenFile } from '@tests/fakes/client-tokens'

const U = absolutePath('/u')

function tokens(file = memoryClientTokenFile()) {
  const ended: AccessHolder[] = []
  const order: string[] = []
  let ids = 0
  const write = file.write.bind(file)
  file.write = async (entries) => {
    order.push('write')
    return write(entries)
  }
  const clients = createClientTokens({
    file,
    endAllOf: (holder) => {
      order.push('endAllOf')
      ended.push(holder)
    },
    now: () => 7_000,
    newClientId: () => `client-${++ids}`
  })
  return { clients, file, ended, order }
}

async function created(clients: ReturnType<typeof tokens>['clients'], name = 'Codex') {
  const result = await clients.create(name, U)
  if ('reason' in result) throw new Error(result.reason)
  return result
}

describe('Client-Tokens', () => {
  it('legt ein Token an: Klartext nur einmal, gespeichert nur der Hash', async () => {
    const { clients, file } = tokens()
    await clients.load()
    const { token, entry } = await created(clients)
    expect(token).toMatch(CLIENT_TOKEN_PATTERN)
    expect(entry).toEqual({
      clientId: 'client-1',
      name: 'Codex',
      environment: U,
      hint: token.slice(0, 8) + '…',
      createdAt: 7_000
    })
    expect(file.written()).not.toContain(token)
    expect(file.written()).toMatch(/"hash":"[0-9a-f]{64}"/)
    expect(clients.list()).toEqual([entry])
    expect(clients.recognize(token)).toEqual(entry)
  })

  it('zwei Clients gleichen Namens bleiben getrennt', async () => {
    const { clients } = tokens()
    await clients.load()
    const first = await created(clients)
    const second = await created(clients)
    expect(first.entry.clientId).not.toBe(second.entry.clientId)
    expect(clients.recognize(first.token)?.clientId).toBe('client-1')
    expect(clients.recognize(second.token)?.clientId).toBe('client-2')
  })

  it('ein widerrufenes Token wird abgewiesen; erst gespeichert, dann enden die Zugriffe', async () => {
    const { clients, ended, order } = tokens()
    await clients.load()
    const { token, entry } = await created(clients)
    const other = await created(clients)
    order.length = 0
    expect(await clients.revoke(entry.clientId)).toEqual({ ok: true })
    expect(clients.recognize(token)).toBeUndefined()
    expect(clients.recognize(other.token)).toBeDefined()
    expect(ended).toEqual([{ kind: 'client', clientId: 'client-1' }])
    expect(order).toEqual(['write', 'endAllOf'])
    expect(await clients.revoke(entry.clientId)).toEqual({ reason: 'unknown-client' })
  })

  it('die Tokens überstehen einen neuen Start über die Datei', async () => {
    const file = memoryClientTokenFile()
    const first = tokens(file)
    await first.clients.load()
    const { token } = await created(first.clients)
    const again = tokens(file)
    expect(again.clients.recognize(token)).toBeUndefined()
    await again.clients.load()
    expect(again.clients.recognize(token)?.name).toBe('Codex')
  })

  it('vor dem Laden und bei unlesbarer Datei: nichts erkannt, nichts angelegt', async () => {
    const file = memoryClientTokenFile()
    file.unreadable = true
    const { clients } = tokens(file)
    expect(await clients.create('Codex', U)).toEqual({ reason: 'not-loaded' })
    expect(await clients.load()).toEqual({ reason: 'unreadable' })
    expect(await clients.create('Codex', U)).toEqual({ reason: 'not-loaded' })
    expect(await clients.revoke(v.parse(clientIdSchema, 'client-1'))).toEqual({ reason: 'not-loaded' })
    expect(clients.list()).toEqual([])
  })

  it('ein leerer Name ist invalid-name; scheitert das Schreiben, gilt das Token nicht', async () => {
    const { clients, file } = tokens()
    await clients.load()
    expect(await clients.create('   ', U)).toEqual({ reason: 'invalid-name' })
    file.failWrites = true
    expect(await clients.create('Codex', U)).toEqual({ reason: 'write-failed' })
    expect(clients.list()).toEqual([])
  })

  it('erkennt kein falsch geformtes Token', async () => {
    const { clients } = tokens()
    await clients.load()
    const { token } = await created(clients)
    expect(clients.recognize(token + 'x')).toBeUndefined()
    expect(clients.recognize('mm_' + token.slice(4))).toBeUndefined()
  })

  it('ein Widerruf während eines Anlegens geht nicht verloren, zwei Anlegen auch nicht', async () => {
    const { clients, file } = tokens()
    await clients.load()
    const first = await created(clients)
    const pendingTwo = clients.create('Zwei', U)
    const pendingThree = clients.create('Drei', U)
    const revoked = clients.revoke(first.entry.clientId)
    expect(clients.recognize(first.token)).toBeUndefined()
    const two = await pendingTwo
    const three = await pendingThree
    await revoked
    if ('reason' in two || 'reason' in three) throw new Error('nicht angelegt')
    expect(clients.list().map((entry) => entry.name)).toEqual(['Zwei', 'Drei'])
    expect(clients.recognize(first.token)).toBeUndefined()
    expect(clients.recognize(two.token)?.name).toBe('Zwei')
    const names = [...(file.written() ?? '').matchAll(/"name":"([^"]+)"/g)].map((match) => match[1])
    expect(names).toEqual(['Zwei', 'Drei'])
  })

  it('scheitert das Schreiben beim Widerruf, bleibt das Token in diesem Lauf widerrufen', async () => {
    const { clients, file, ended } = tokens()
    await clients.load()
    const { token, entry } = await created(clients)
    file.failWrites = true
    expect(await clients.revoke(entry.clientId)).toEqual({ reason: 'write-failed' })
    expect(clients.recognize(token)).toBeUndefined()
    expect(ended).toEqual([{ kind: 'client', clientId: entry.clientId }])
  })
})
