// Verbindungen je Absender am lokalen Server (agenten-zugriff/58, A26), gezählt vor TLS und Anmeldung.
import { EventEmitter, once } from 'node:events'
import { connect, type Socket } from 'node:net'
import { afterEach, expect, it, vi } from 'vitest'
import { limitPerSender } from '@src/main/adapters/remote-control/sender-limit'
import { fakeRemoteChat } from '@tests/fakes/remote-chat'
import { pairedDevice } from './paired-device'

const cleanups: (() => unknown)[] = []
afterEach(async () => {
  for (const cleanup of cleanups.splice(0).reverse()) await cleanup()
})

it('schließt die neunte Verbindung einer Adresse und bedient eine zweite Adresse weiter', () => {
  const server = new EventEmitter()
  limitPerSender(server as never)
  function open(remoteAddress: string) {
    const socket = Object.assign(new EventEmitter(), { remoteAddress, destroy: vi.fn() })
    server.emit('connection', socket)
    return socket
  }
  const first = Array.from({ length: 8 }, () => open('192.168.1.7'))
  expect(open('192.168.1.7').destroy).toHaveBeenCalledOnce()
  expect(open('192.168.1.8').destroy).not.toHaveBeenCalled()
  for (const socket of first) expect(socket.destroy).not.toHaveBeenCalled()
  first[0]!.emit('close')
  expect(open('192.168.1.7').destroy).not.toHaveBeenCalled()
  expect(open('192.168.1.7').destroy).toHaveBeenCalledOnce()
})

it('zählt am echten Server Verbindungen vor und nach der Anmeldung und gibt geschlossene wieder frei', async () => {
  const phone = await pairedDevice(fakeRemoteChat(), cleanups)
  // Wie viele der eigenen Aufrufe noch eine Verbindung halten, weiß nur Node; der Strom hält sicher eine.
  await phone.follow()
  const port = Number(new URL(phone.url).port)
  const sockets: Socket[] = []
  const closed = new Set<Socket>()
  cleanups.push(() => sockets.forEach((socket) => socket.destroy()))
  async function open() {
    const socket = connect(port, '127.0.0.1')
    sockets.push(socket)
    socket.on('error', () => {})
    socket.on('close', () => closed.add(socket))
    await once(socket, 'connect')
  }
  for (let i = 0; i < 9; i++) await open()
  // Neun ohne Anmeldung, dazu der Strom: Mindestens zwei sind zu viel.
  await expect.poll(() => closed.size).toBeGreaterThanOrEqual(2)
  expect(sockets.length - closed.size).toBeGreaterThan(0)
  await expect(phone.call('/sessions')).rejects.toThrow()
  for (const socket of sockets) socket.destroy()
  await expect.poll(async () => (await phone.call('/sessions').catch(() => undefined))?.status).toBe(200)
})
