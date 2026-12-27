import { describe, expect, it } from 'vitest'
import { childEntry, ROOT_ENTRY } from '@src/shared/brands'
import {
  GUEST_SCHEME,
  allowsGuestRequest,
  blockedLoadReason,
  devOriginOf,
  guestFileUrl,
  guestUrlOf,
  proxyBypassOf,
  sourceKeyOf,
  type GuestSource
} from '@src/shared/browser-policy'

const entry = childEntry(ROOT_ENTRY, 'docs', 'kunden.html')!
const file: GuestSource = { kind: 'file', root: 'C:/projekt', entry }
const dev: GuestSource = { kind: 'url', origin: 'http://127.0.0.1:5173', route: '/kunden' }
const devHmr: GuestSource = { ...dev, hmrPort: 24678 }

describe('Herkunft einer Dev-URL (S1, S9)', () => {
  it('nimmt nur http auf Loopback, ohne Pfad und Zugangsdaten', () => {
    expect(devOriginOf('http://127.0.0.1:5173')).toBe('http://127.0.0.1:5173')
    expect(devOriginOf('http://localhost:5173')).toBe('http://localhost:5173')
    expect(devOriginOf('http://[::1]:5173')).toBe('http://[::1]:5173')
    expect(devOriginOf('http://localhost')).toBe('http://localhost')
  })

  it('blockt https und fremde Hosts (Adresse blockiert), auch Kurzformen von 127.0.0.1', () => {
    for (const origin of [
      'https://localhost:5173',
      'https://example.com',
      'http://example.com',
      'http://10.0.0.1:5173',
      'http://0.0.0.0:5173',
      'http://foo.localhost:5173',
      'ws://127.0.0.1:5173'
    ])
      expect(devOriginOf(origin), origin).toEqual({ reason: 'blocked-origin' })
  })

  it('weist Unlesbares, Pfade und Zugangsdaten als ungültig ab', () => {
    for (const origin of ['kaputt', 'http://127.0.0.1:5173/pfad', 'http://a@127.0.0.1:5173', 'file:///etc'])
      expect(devOriginOf(origin), origin).toEqual({ reason: 'invalid-address' })
  })
})

describe('Adresse des Gastes', () => {
  it('lädt Projekt-HTML über das eigene Schema unter genau einer Adresse', () => {
    expect(guestUrlOf(file)).toBe(`${GUEST_SCHEME}://page/kunden.html`)
    const odd = childEntry(ROOT_ENTRY, 'a b(ü).html')!
    expect(guestFileUrl(odd)).toBe(`${GUEST_SCHEME}://page/index.html`)
    expect(guestUrlOf({ ...file, entry: childEntry(ROOT_ENTRY, 'notiz.txt')! })).toEqual({ reason: 'invalid-address' })
  })

  it('setzt Herkunft und Route zusammen; eine Route, die die Herkunft verschiebt, ist ungültig', () => {
    expect(guestUrlOf({ ...dev, route: '/a?b=1#c' })).toBe('http://127.0.0.1:5173/a?b=1#c')
    expect(guestUrlOf({ ...dev, route: '@evil.test/' })).toEqual({ reason: 'invalid-address' })
    expect(guestUrlOf({ ...dev, route: '//evil.test/' })).toEqual({ reason: 'invalid-address' })
    expect(guestUrlOf({ ...dev, origin: 'https://localhost:5173' })).toEqual({ reason: 'blocked-origin' })
  })
})

describe('Anfragen und Navigationen des Gastes (onBeforeRequest, will-*-navigate, will-redirect)', () => {
  it('Projekt-HTML: nur die eine Gast-Adresse, data:, blob:, about:blank', () => {
    const allowed = [
      `${GUEST_SCHEME}://page/kunden.html`,
      `${GUEST_SCHEME}://page/kunden.html#abschnitt`,
      'data:text/plain,x',
      `blob:${GUEST_SCHEME}://page/0d4e`,
      'about:blank'
    ]
    for (const url of allowed) expect(allowsGuestRequest(file, url), url).toBe(true)
    const denied = [
      `${GUEST_SCHEME}://page/secret.txt`,
      `${GUEST_SCHEME}://page/kunden.html?x=1`,
      `${GUEST_SCHEME}://andere/kunden.html`,
      'http://127.0.0.1:47401/t/fetch',
      'file:///C:/Windows/win.ini',
      'about:srcdoc',
      'mailto:niemand@example.invalid',
      'kaputt'
    ]
    for (const url of denied) expect(allowsGuestRequest(file, url), url).toBe(false)
  })

  it('Dev-URL: nur die registrierte Herkunft und ws:// derselben, kein anderer Port, kein https', () => {
    const allowed = [
      'http://127.0.0.1:5173/',
      'http://127.0.0.1:5173/sw.js',
      'ws://127.0.0.1:5173/hmr',
      'data:image/png;base64,AA==',
      'blob:http://127.0.0.1:5173/5c1d',
      'about:blank'
    ]
    for (const url of allowed) expect(allowsGuestRequest(dev, url), url).toBe(true)
    const denied = [
      'http://localhost:5173/',
      'http://127.0.0.1:5174/',
      'https://127.0.0.1:5173/',
      'wss://127.0.0.1:5173/hmr',
      'ws://127.0.0.1:24678/',
      'http://u:p@127.0.0.1:5173/',
      'http://127.0.0.1:5173@evil.test/',
      `${GUEST_SCHEME}://page/kunden.html`,
      'http://10.255.255.1/t/private'
    ]
    for (const url of denied) expect(allowsGuestRequest(dev, url), url).toBe(false)
  })

  it('Dev-URL mit registriertem HMR-Port: nur ws:// dorthin, kein http', () => {
    expect(allowsGuestRequest(devHmr, 'ws://127.0.0.1:24678/')).toBe(true)
    expect(allowsGuestRequest(devHmr, 'http://127.0.0.1:24678/')).toBe(false)
    expect(allowsGuestRequest(devHmr, 'ws://localhost:24678/')).toBe(false)
  })
})

describe('Proxy und Partition', () => {
  it('nimmt Loopback die eingebaute Ausnahme; nur die Dev-Herkunft (und ihr HMR-Port) gehen direkt', () => {
    expect(proxyBypassOf(file)).toBe('<-loopback>')
    expect(proxyBypassOf(dev)).toBe('<-loopback>;127.0.0.1:5173')
    expect(proxyBypassOf(devHmr)).toBe('<-loopback>;127.0.0.1:5173;127.0.0.1:24678')
    expect(proxyBypassOf({ kind: 'url', origin: 'http://localhost', route: '/' })).toBe('<-loopback>;localhost:80')
    expect(proxyBypassOf({ kind: 'url', origin: 'http://[::1]:5173', route: '/' })).toBe('<-loopback>;[::1]:5173')
  })

  it('gibt jeder Quelle einen eigenen Schlüssel: Wurzel und Datei, Herkunft und HMR-Port', () => {
    expect(sourceKeyOf(file)).toBe('file:C:/projekt|docs/kunden.html')
    expect(sourceKeyOf({ ...file, root: 'C:/worktree' })).not.toBe(sourceKeyOf(file))
    expect(sourceKeyOf(dev)).toBe('http://127.0.0.1:5173')
    expect(sourceKeyOf({ ...dev, route: '/anders' })).toBe(sourceKeyOf(dev))
    expect(sourceKeyOf(devHmr)).toBe('http://127.0.0.1:5173+hmr:24678')
  })

  it('ein Prüftab bekommt seinen eigenen Schlüssel, nie den der anderen Tabs (design-studio/20)', () => {
    expect(sourceKeyOf({ ...dev, isolation: 't9' })).toBe('http://127.0.0.1:5173|check:t9')
    expect(sourceKeyOf({ ...file, isolation: 't9' })).toBe('file:C:/projekt|docs/kunden.html|check:t9')
    expect(sourceKeyOf({ ...dev, isolation: 't9' })).not.toBe(sourceKeyOf({ ...dev, isolation: 't8' }))
  })
})

describe('Gescheitertes Laden als „Adresse blockiert“', () => {
  it('ordnet abgebrochene, am Proxy abgewiesene und Zertifikatsfehler zu', () => {
    for (const code of [-20, -111, -130, -200, -202, -299])
      expect(blockedLoadReason(code), String(code)).toBe('blocked-origin')
    for (const code of [-3, -102, -105, -6, -300]) expect(blockedLoadReason(code), String(code)).toBeUndefined()
  })
})
