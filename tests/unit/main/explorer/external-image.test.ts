import { describe, expect, it, vi } from 'vitest'
import { loadExternalImage } from '@src/main/explorer/external-image'
import { publicAddress, imageRequest } from '@src/main/adapters/node-https/image'
import type { ImageNetwork } from '@src/main/ports/image-network'

const address = 'https://images.example.org/Abbildung.png'
const host = 'images.example.org'
const data = new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10])
const image = { data, mimeType: 'image/png' }
function setup() {
  const network = vi.fn<ImageNetwork>().mockResolvedValue(image)
  const domains: Record<string, 'allow' | 'block'> = {}
  const load = (once = false, url = address) => loadExternalImage(network, { address: url, once }, () => domains)
  return { network, domains, load }
}
describe('Freigabe externer Bilder', () => {
  it('fragt vor der Entscheidung nichts ab, erlaubt nur die einzelne Anfrage und respektiert eine Sperre', async () => {
    const { network, load, domains } = setup()
    expect(await load()).toEqual({ reason: 'approval' })
    expect(network).not.toHaveBeenCalled()
    expect(await load(true)).toEqual(image)
    expect(await load()).toEqual({ reason: 'approval' })
    domains[host] = 'block'
    expect(await load(true)).toEqual({ reason: 'blocked' })
    expect(network).toHaveBeenCalledOnce()
  })
  it('prüft vor jedem weiteren Ziel und folgt keinem nicht freigegebenen Wechsel', async () => {
    const { network, load, domains } = setup()
    domains[host] = 'allow'
    const redirect = 'https://other.example.org/Figur.png'
    network.mockResolvedValueOnce({ redirect })
    expect(await load()).toEqual({ redirect })
    expect(network).toHaveBeenCalledOnce()
    domains['other.example.org'] = 'allow'
    network.mockResolvedValueOnce({ redirect })
    expect(await load()).toEqual(image)
    expect(network).toHaveBeenCalledTimes(3)
  })
  it('begrenzt Schleifen und verwirft nach Widerruf eintreffende Daten', async () => {
    const { network, load, domains } = setup()
    network.mockResolvedValue({ redirect: '/weiter.png' })
    expect(await load(true)).toEqual({ reason: 'failed' })
    expect(network.mock.calls.length).toBeLessThan(7)
    domains[host] = 'allow'
    network.mockImplementation(async () => {
      domains[host] = 'block'
      return image
    })
    expect(await load()).toEqual({ reason: 'blocked' })
  })
  it.each([
    'http://example.org/a',
    'https://user:pw@example.org/a',
    'https://example.org:8443/x',
    'https://127.0.0.1/x',
    'https://[::1]/x',
    'https://localhost/x',
    'https://rechner.local/x',
    'file:///c:/foo'
  ])('blockiert %s vor dem Netz', async (url) => {
    const { network, load } = setup()
    expect(await load(true, url)).toEqual({ reason: 'blocked' })
    expect(network).not.toHaveBeenCalled()
  })
  it('verwirft übergroße, falsch deklarierte und aktive Bilddaten', async () => {
    const { network, load } = setup()
    network.mockResolvedValueOnce({ data: new Uint8Array(20 * 1024 * 1024 + 1), mimeType: 'image/png' })
    expect(await load(true)).toEqual({ reason: 'too-large' })
    network.mockResolvedValueOnce({ ...image, mimeType: 'image/jpeg' })
    expect(await load(true)).toEqual({ reason: 'type' })
    network.mockResolvedValueOnce({ data: new TextEncoder().encode('<svg/>'), mimeType: 'image/svg+xml' })
    expect(await load(true)).toEqual({ reason: 'type' })
  })
})

describe('Anonyme Bildanfrage', () => {
  it.each([
    '127.0.0.1',
    '10.0.0.1',
    '192.168.10.1',
    '172.31.0.1',
    '169.254.169.254',
    '100.64.0.1',
    '224.1.1.1',
    '0.0.0.0',
    '::1',
    '::ffff:127.0.0.1',
    'fe80::a',
    'fd00::1',
    '2001:db8::1',
    '2002:7f00:1::1'
  ])('verwirft nicht öffentliche Adresse %s', (ip) => expect(publicAddress(ip)).toBe(false))
  it('bindet das Ziel an die geprüfte Adresse, ohne Cookies, Referer oder Anmeldedaten', () => {
    expect(publicAddress('8.8.8.8')).toBe(true)
    const request = imageRequest(new URL(address + '?version=1#fragment'), '8.8.8.8')
    expect(request).toMatchObject({
      hostname: '8.8.8.8',
      servername: host,
      agent: false,
      path: '/Abbildung.png?version=1'
    })
    expect(Object.keys(request.headers)).toEqual(['Host', 'Accept'])
    expect(request.headers.Host).toBe(host)
  })
})
