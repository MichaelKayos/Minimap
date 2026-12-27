import { Readable } from 'node:stream'
import { EventEmitter } from 'node:events'
import { beforeEach, expect, it, vi } from 'vitest'
import { imageNetwork } from '@src/main/adapters/node-https/image'

const network = vi.hoisted(() => ({ get: vi.fn(), lookup: vi.fn() }))
vi.mock('node:dns/promises', () => ({ lookup: network.lookup }))
vi.mock('node:https', () => ({ get: network.get }))

const url = 'https://pictures.example.org/file.png'
beforeEach(() => {
  vi.resetAllMocks()
  network.lookup.mockResolvedValue([{ address: '8.8.8.8' }])
})

function answer(statusCode: number, headers: Record<string, string>, chunks: string[] = []) {
  const response = Object.assign(Readable.from(chunks.map((part) => Buffer.from(part))), { statusCode, headers })
  network.get.mockImplementation((_options: unknown, ready: (value: unknown) => void) => {
    ready(response)
    return new EventEmitter()
  })
}

it('blockiert gemischte DNS-Antworten vor dem Verbindungsaufbau', async () => {
  network.lookup.mockResolvedValue([{ address: '8.8.8.8' }, { address: '10.0.0.1' }])
  expect(await imageNetwork(url, 10)).toEqual({ reason: 'blocked' })
  expect(network.get).not.toHaveBeenCalled()
})

it('übergibt eine Weiterleitung an die Freigabe und folgt ihr nie selbst', async () => {
  answer(302, { location: 'https://anderes.example.org/img' })
  expect(await imageNetwork(url, 10)).toEqual({ redirect: 'https://anderes.example.org/img' })
  expect(network.lookup).toHaveBeenCalledOnce()
  expect(network.get).toHaveBeenCalledOnce()
})

it('beendet zu große Antworten auch ohne Größenangabe', async () => {
  answer(200, { 'content-length': '11' })
  expect(await imageNetwork(url, 10)).toEqual({ reason: 'too-large' })
  answer(200, {}, ['12345', '67890', '1'])
  expect(await imageNetwork(url, 10)).toEqual({ reason: 'too-large' })
})

it('verwendet die einmal geprüfte Adresse und sendet weder Cookies noch einen Referer', async () => {
  answer(200, { 'content-type': 'image/png; charset=binary', 'set-cookie': 'ignore=1' }, ['abc', 'def'])
  const result = await imageNetwork(url, 6)
  expect(network.lookup).toHaveBeenCalledOnce()
  const options = network.get.mock.calls[0]![0]
  expect(options.hostname).toBe('8.8.8.8')
  expect(Object.keys(options.headers)).toEqual(['Host', 'Accept'])
  expect(result).toEqual({ data: Buffer.from('abcdef'), mimeType: 'image/png' })
})

it('lehnt aktive oder nicht verfügbare Transportwege ab', async () => {
  expect(await imageNetwork('file:///test', 1)).toEqual({ reason: 'blocked' })
  answer(200, { 'content-encoding': 'gzip' })
  expect(await imageNetwork(url, 10)).toEqual({ reason: 'failed' })
  network.lookup.mockRejectedValue(new Error())
  expect(await imageNetwork(url, 10)).toEqual({ reason: 'failed' })
})
