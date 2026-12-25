import { it, expect } from 'vitest'
import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { pairing, identity } from '@src/main/adapters/remote-control/identity'
import { listen } from '@src/main/adapters/remote-control'
import { request } from 'node:https'
import { fakeRemoteChat } from '@tests/fakes/remote-chat'

it('koppelt über HTTPS nur einmal, merkt sich das Handy je Profil und widerruft den Zugang', async () => {
  const folder = await mkdtemp(join(tmpdir(), 'minimap-pairing-'))
  try {
    const devices = await pairing(folder, 'chat')
    const keys = await identity(folder, ['127.0.0.1'])
    if (!keys) throw Error()
    const server = await listen(
      fakeRemoteChat({
        read: async () => ({ sequence: 1, status: 'free', writable: true, turns: [] }),
        send: async (_id, text) => (text === 'Weiter' ? { value: true } : { reason: 'changed' }),
        act: async (_action, allowed) => (allowed() ? { value: true } : { reason: 'gone' })
      }),
      keys,
      devices,
      { page: new Map([['/', { data: '<html></html>', kind: 'text/html' }]]) },
      0
    )
    if ('reason' in server) throw Error()
    try {
      function call(path: string, token: string, origin = serverUrl, body?: string) {
        return new Promise<{ status: number | undefined; data: string }>((resolve, reject) => {
          const req = request(
            serverUrl + path,
            {
              method: path === '/pair' || body !== undefined ? 'POST' : 'GET',
              ca: keys?.cert,
              headers: {
                ...(body !== undefined && {
                  'Content-Type': 'application/json',
                  'Content-Length': Buffer.byteLength(body)
                }),
                Origin: origin,
                Authorization: 'Bearer ' + token
              }
            },
            (res) => {
              let data = ''
              res.on('data', (chunk) => {
                data += chunk
              })
              res.on('end', () => resolve({ status: res.statusCode, data }))
            }
          )
          req.on('error', reject)
          req.end(body)
        })
      }
      const serverUrl = server.url
      const code = server.code
      expect((await call('/chat', code)).status).toBe(401)
      expect((await call('/pair', code, 'https://example.org')).status).toBe(403)
      const result = await call('/pair', code)
      expect(result.status).toBe(200)
      expect(server.code).toBe('')
      expect((await call('/pair', code)).status).toBe(401)
      expect((await call('/sessions', result.data)).status).toBe(200)
      expect((await pairing(folder, 'chat')).allows(result.data)).toBe(true)
      expect((await pairing(folder, 'other')).allows(result.data)).toBe(false)
      expect(server.details().checked).toBe(true)
      expect(devices.controls(result.data)).toBe(false)
      const first = devices.devices()[0]!
      const token = result.data
      const message = { id: crypto.randomUUID(), sequence: 1, prompt: 'Weiter' }
      const key = { id: message.id, sequence: 1, decision: 'key', key: 'up' }
      for (const path of ['/', '/manifest.webmanifest', '/worker.js', '/chat/' + message.id])
        expect((await call(path, token)).status).toBe(200)
      expect((await call('/prompt', token, serverUrl, JSON.stringify(message))).status).toBe(204)
      const late = JSON.stringify({ ...message, prompt: 'Zu spät' })
      expect(await call('/prompt', token, serverUrl, late)).toEqual({ status: 409, data: '{"reason":"changed"}' })
      expect((await call('/prompt', token, serverUrl, '{')).status).toBe(400)
      expect((await call('/action', token, serverUrl, JSON.stringify(key))).status).toBe(403)
      expect((await call('/action', token, serverUrl, '{}')).status).toBe(400)
      expect((await call('/prompt', token, 'https://example.org', JSON.stringify(message))).status).toBe(403)
      expect((await call('/missing', token)).status).toBe(404)
      await devices.manage(first.id, { control: true })
      expect(devices.controls(result.data)).toBe(true)
      expect((await call('/action', token, serverUrl, JSON.stringify(key))).status).toBe(204)
      await new Promise<void>((resolve, reject) => {
        const req = request(
          serverUrl + '/events/',
          { ca: keys?.cert, headers: { Authorization: 'Bearer ' + token } },
          (res) => {
            // Das Handy zeigt daran, welche Rechte es hat.
            const control = res.headers['x-minimap-control']
            res.once('data', (chunk) => {
              res.destroy()
              if (control === 'true' && String(chunk).includes('changed')) resolve()
              else reject(Error('Keine Aktualisierung'))
            })
          }
        )
        req.on('error', reject)
        req.end()
      })
      devices.invite()
      const second = await call('/pair', devices.invitation())
      expect(second.status).toBe(200)
      expect(devices.devices()).toHaveLength(2)
      expect(devices.controls(second.data)).toBe(false)
      expect((await pairing(folder, 'chat')).controls(result.data)).toBe(true)
      await devices.manage(first.id)
      expect(devices.allows(result.data)).toBe(false)
      expect(devices.allows(second.data)).toBe(true)
      await server.forget()
      expect(devices.allows(second.data)).toBe(false)
      expect((await call('/chat', result.data)).status).toBe(401)
      expect((await pairing(folder, 'chat')).allows(result.data)).toBe(false)
    } finally {
      server.dispose()
    }
  } finally {
    await rm(folder, { recursive: true, force: true })
  }
})

it('gibt einen kurzen Code aus und beendet ihn nach fünf falschen, bis ein neuer kommt', async () => {
  const folder = await mkdtemp(join(tmpdir(), 'minimap-pairing-'))
  try {
    const devices = await pairing(folder, 'chat')
    const first = devices.invitation()
    expect(first).toMatch(/^\d{6}$/)
    const wrong = first === '000000' ? '000001' : '000000'
    for (let i = 0; i < 4; i++) expect(await devices.exchange(wrong)).toBeUndefined()
    expect(devices.invitation()).toBe(first)
    await devices.exchange(wrong)
    expect(devices.invitation()).toBe('')
    expect(await devices.exchange(first)).toBeUndefined()
    devices.invite()
    // Eine neue Einladung zählt wieder von vorn.
    const second = devices.invitation()
    await devices.exchange(second === '000000' ? '000001' : '000000')
    expect(await devices.exchange(second)).toMatch(/^[0-9a-f]{64}$/)
  } finally {
    await rm(folder, { recursive: true, force: true })
  }
})
