// Die Handyseite über den echten HTTPS-Server (remote-control/03): eine feste Liste gebauter Dateien mit strenger
// Inhaltsrichtlinie. Der Ordner steht für `out/phone`; den Bau selbst prüft tests/unit/scripts/phone-bundle.test.ts.
import { mkdir, mkdtemp, readdir, rm, writeFile } from 'node:fs/promises'
import { request } from 'node:https'
import type { IncomingHttpHeaders } from 'node:http'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'
import { listen, serveRemote } from '@src/main/adapters/remote-control'
import { identity, pairing } from '@src/main/adapters/remote-control/identity'
import { pageFiles } from '@src/main/adapters/remote-control/page-files'
import { fakeRemoteChat } from '@tests/fakes/remote-chat'

type Share = Exclude<Awaited<ReturnType<typeof listen>>, { reason: string }>

let folder: string
let cert: string
let share: Share

beforeAll(async () => {
  folder = await mkdtemp(join(tmpdir(), 'minimap-phone-'))
  const page = join(folder, 'phone')
  await mkdir(join(page, 'assets'), { recursive: true })
  await writeFile(
    join(page, 'index.html'),
    '<!doctype html><html lang="de" data-scope=""><title>Minimap</title></html>'
  )
  await writeFile(join(page, 'assets', 'index-1.js'), 'export {}')
  await writeFile(join(page, 'assets', 'index-1.css'), 'body{}')
  await writeFile(join(page, 'assets', 'inter.woff2'), 'schrift')
  await writeFile(join(page, 'assets', 'index-1.js.map'), '{}')
  await writeFile(join(folder, 'geheim.js'), 'geheim')
  const keys = await identity(folder, ['127.0.0.1'])
  if (!keys) throw Error('Kein Zertifikat')
  cert = keys.cert
  const files = await pageFiles(page)
  if (!files) throw Error('Keine Seite')
  const result = await listen(fakeRemoteChat(), keys, await pairing(folder, 'chat'), { page: files }, 0)
  if ('reason' in result) throw Error(result.reason)
  share = result
})

afterAll(async () => {
  share.dispose()
  await rm(folder, { recursive: true, force: true })
})

function get(path: string) {
  return new Promise<{ status: number | undefined; headers: IncomingHttpHeaders; data: string }>((resolve, reject) => {
    const req = request(share.url, { path, ca: cert }, (res) => {
      let data = ''
      res.on('data', (chunk) => (data += chunk))
      res.on('end', () => resolve({ status: res.statusCode, headers: res.headers, data }))
    })
    req.on('error', reject)
    req.end()
  })
}

describe('Handyseite vom lokalen Server', () => {
  it('liefert die Seite mit Sprache und Kennung der Freigabe', async () => {
    const page = await get('/')
    expect(page.status).toBe(200)
    expect(page.headers['content-type']).toBe('text/html; charset=utf-8')
    expect(page.data).toMatch(/<html lang="de" data-scope="[0-9a-f]{64}">/)
  })

  it('liefert Skript, Stil und Schrift des Baus mit ihrer Art', async () => {
    const kinds = await Promise.all(
      ['/assets/index-1.js', '/assets/index-1.css', '/assets/inter.woff2'].map(async (path) => {
        const { status, headers } = await get(path)
        return [status, headers['content-type']]
      })
    )
    expect(kinds).toEqual([
      [200, 'text/javascript; charset=utf-8'],
      [200, 'text/css; charset=utf-8'],
      [200, 'font/woff2']
    ])
  })

  it('kennt nur die Liste: keine anderen Arten, keine Wege aus dem Ordner', async () => {
    for (const path of [
      '/assets/index-1.js.map',
      '/assets/../../geheim.js',
      '/assets/%2e%2e/%2e%2e/geheim.js',
      '/index.html'
    ])
      expect([path, (await get(path)).status]).toEqual([path, 401])
  })

  it('antwortet immer mit genau dieser Inhaltsrichtlinie: ohne Skript und Stil in der Seite, ohne eval', async () => {
    const policy =
      "default-src 'none'; manifest-src 'self'; worker-src 'self'; img-src 'self' data:; script-src 'self'; style-src 'self'; font-src 'self'; connect-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'"
    for (const path of ['/', '/assets/index-1.js', '/manifest.webmanifest', '/worker.js', '/sessions']) {
      const { headers } = await get(path)
      expect([path, headers['content-security-policy']]).toEqual([path, policy])
      expect(headers['cache-control']).toBe('no-store')
      expect(headers['x-content-type-options']).toBe('nosniff')
      expect(headers['referrer-policy']).toBe('no-referrer')
    }
  })

  it('beginnt ohne gebaute Seite keine Freigabe und nennt den Grund, statt einen Code ins Leere zu zeigen', async () => {
    const unfinished = join(folder, 'ohne-skript')
    await mkdir(join(unfinished, 'assets'), { recursive: true })
    await writeFile(join(unfinished, 'index.html'), '<!doctype html>')
    for (const from of [join(folder, 'fehlt'), unfinished])
      expect(await serveRemote(fakeRemoteChat(), () => Buffer.alloc(0), 'linux', { pageRoot: from })).toEqual({
        reason: 'unbuilt'
      })
  })

  it('legt Zertifikat und Kopplungen nur in den vorgegebenen Ordner und lauscht nur auf der vorgegebenen Adresse', async () => {
    const own = join(folder, 'eigener-ordner')
    const place = { pageRoot: join(folder, 'phone'), folder: own, addresses: ['127.0.0.1'], port: 0 }
    const result = await serveRemote(fakeRemoteChat(), () => Buffer.alloc(0), 'linux', place)
    if ('reason' in result) throw Error(result.reason)
    expect(result.url).toMatch(/^https:\/\/127\.0\.0\.1:\d+$/)
    expect(result.url).not.toMatch(/:47831$/)
    expect(await readdir(own)).toEqual(['local.pem'])
    expect(result.code).toMatch(/^\d{6}$/)
    result.dispose()
  })

  it('öffnet beim Start mit der App keine Einladung, erst auf Wunsch', async () => {
    const own = join(folder, 'mit-der-app')
    const place = { pageRoot: join(folder, 'phone'), folder: own, addresses: ['127.0.0.1'], port: 0 }
    const result = await serveRemote(fakeRemoteChat(), () => Buffer.alloc(0), 'linux', place, undefined, false)
    if ('reason' in result) throw Error(result.reason)
    expect(result.code).toBe('')
    result.invite()
    expect(result.code).toMatch(/^\d{6}$/)
    result.dispose()
  })

  it('beendet die Einladung, wenn der Server gar nicht erst entsteht: Zertifikat und Schlüssel passen nicht zusammen', async () => {
    const own = join(folder, 'falscher-schluessel')
    const [one, other] = [await identity(join(own, 'a'), ['127.0.0.1']), await identity(join(own, 'b'), ['127.0.0.1'])]
    if (!one || !other) throw Error('Kein Zertifikat')
    await writeFile(join(own, 'cert.pem'), one.cert)
    await writeFile(join(own, 'key.pem'), other.key)
    vi.useFakeTimers({ toFake: ['Date', 'setTimeout', 'clearTimeout'] })
    try {
      const log = { info: vi.fn(), warn: vi.fn(), error: vi.fn() }
      const place = { pageRoot: join(folder, 'phone'), folder: own, addresses: ['127.0.0.1'], port: 0 }
      const result = await serveRemote(fakeRemoteChat(), () => Buffer.alloc(0), 'linux', place, log)
      expect(result).toEqual({ reason: 'certificate' })
      vi.advanceTimersByTime(31 * 60_000)
      expect(log.info.mock.calls.map(([, details]) => details)).toEqual([
        { reason: 'invitation-ended', cause: 'stopped' }
      ])
      expect(vi.getTimerCount()).toBe(0)
    } finally {
      vi.useRealTimers()
    }
  })
})
