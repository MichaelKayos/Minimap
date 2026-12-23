import { describe, expect, it } from 'vitest'
import { childEntry, ROOT_ENTRY } from '@src/shared/brands'
import {
  allowsPackageRequest,
  interactionInstanceOf,
  interactionPartitionOf,
  isPackageDocument,
  PACKAGE_CSP,
  packageFileOf,
  packageUrlOf
} from '@src/shared/interactions/guest-package'
import { FRAME_CSP } from '@src/shared/preview-frame'

const index = childEntry(ROOT_ENTRY, 'index.html')!
const page = { kind: 'file', root: 'C:/pakete/p1', entry: index, isolation: 'int-1' } as const
const url = (path: string) => `minimap-interaction://package/${path}`

describe('Adressen des Pakets (Auftrag 03)', () => {
  it('liefert Dateien des Pakets mit Typ nach Endung; Abfrage und Fragment zählen nicht', () => {
    expect(packageUrlOf(index)).toBe(url('index.html'))
    expect(packageFileOf(url('index.html'))).toEqual({ entry: 'index.html', type: 'text/html; charset=utf-8' })
    expect(packageFileOf(url('css/stil.css?v=2#oben'))).toEqual({
      entry: 'css/stil.css',
      type: 'text/css; charset=utf-8'
    })
    expect(packageFileOf(url('app.js'))?.type).toBe('text/javascript; charset=utf-8')
    expect(packageFileOf(url('bild.PNG'))?.type).toBe('image/png')
  })

  it('weist Ausbrüche, Punktdateien, Kodierungen, fremde Hosts und unbekannte Endungen ab', () => {
    for (const path of [
      '..%2fgeheim.js',
      '..%5cgeheim.js',
      'a%2fb.js',
      '.env',
      'ordner/.git/config.js',
      'datei.',
      'a\\b.js',
      'skript.exe',
      'ohne-endung',
      '',
      'a/b/c/d/e/f/g/h/i.js',
      'a//b.js'
    ])
      expect(packageFileOf(url(path)), path).toBeUndefined()
    // `..`, auch als `%2e%2e`, fällt beim Lesen der Adresse weg und bleibt im Paket: nie darüber.
    expect(packageFileOf(url('../geheim.js'))?.entry).toBe('geheim.js')
    expect(packageFileOf(url('%2e%2e/%2e%2e/geheim.js'))?.entry).toBe('geheim.js')
    for (const other of [
      'minimap-interaction://anderer/index.html',
      'minimap-interaction://nutzer:pw@package/index.html',
      'minimap-interaction://package:8080/index.html',
      'minimap-studio://page/index.html',
      'file:///C:/pakete/p1/index.html',
      'http://127.0.0.1/index.html'
    ])
      expect(packageFileOf(other), other).toBeUndefined()
  })

  it('erlaubt Anfragen nur an das eigene Paket, data:, blob: und about:blank', () => {
    for (const allowed of [url('app.js'), 'data:text/plain,x', 'blob:minimap-interaction://package/1', 'about:blank'])
      expect(allowsPackageRequest(allowed), allowed).toBe(true)
    for (const denied of [
      'http://127.0.0.1:5173/',
      'https://example.com/',
      'ws://localhost:1/',
      'file:///C:/Windows/win.ini',
      'minimap-studio://page/index.html',
      url('geheim.exe'),
      'chrome://version',
      'kein url'
    ])
      expect(allowsPackageRequest(denied), denied).toBe(false)
  })

  it('navigiert nur im geladenen Dokument', () => {
    expect(isPackageDocument(url('index.html'), url('index.html#teil'))).toBe(true)
    expect(isPackageDocument(url('index.html'), url('zweite.html'))).toBe(false)
    expect(isPackageDocument(url('index.html'), 'http://127.0.0.1/')).toBe(false)
  })
})

describe('Instanz und Partition (Q31)', () => {
  it('nimmt nur eine HTML-Datei mit gültiger Instanz; sonst keine Interaktionsseite', () => {
    expect(interactionInstanceOf(page)).toBe('int-1')
    expect(interactionInstanceOf({ ...page, isolation: undefined })).toBeUndefined()
    expect(interactionInstanceOf({ ...page, isolation: '../x' })).toBeUndefined()
    expect(interactionInstanceOf({ ...page, root: '' })).toBeUndefined()
    expect(interactionInstanceOf({ ...page, entry: childEntry(ROOT_ENTRY, 'app.js')! })).toBeUndefined()
    expect(interactionInstanceOf({ ...page, entry: childEntry(ROOT_ENTRY, '.versteckt.html')! })).toBeUndefined()
    expect(interactionInstanceOf({ kind: 'url', origin: 'http://127.0.0.1:1', route: '/', isolation: 'x' })).toBe(
      undefined
    )
  })

  it('gibt jeder Instanz eine eigene flüchtige Partition, getrennt von denen des Studios', () => {
    expect(interactionPartitionOf('int-1')).toBe('interaction:int-1')
    expect(interactionPartitionOf('int-1')).not.toBe(interactionPartitionOf('int-2'))
    expect(interactionPartitionOf('int-1')).not.toMatch(/^(persist|studio):/)
  })
})

describe('CSP der Paketdateien', () => {
  const directives = new Map(PACKAGE_CSP.split('; ').map((part) => [part.split(' ', 1)[0], part]))

  it('nimmt die Rahmen-CSP und lässt nur Dateien des eigenen Schemas zusätzlich zu', () => {
    expect(directives.get('sandbox')).toBe('sandbox allow-scripts allow-forms')
    expect(directives.get('default-src')).toBe("default-src 'none'")
    expect(directives.get('form-action')).toBe("form-action 'none'")
    // Ohne `webrtc 'block'` wie die Rahmen-CSP: Electron kennt die Direktive nicht (infrastructure/27).
    expect(directives.has('webrtc')).toBe(false)
    for (const name of ['script-src', 'style-src', 'img-src', 'font-src', 'media-src'])
      expect(directives.get(name), name).toMatch(/ minimap-interaction:$/)
    expect(PACKAGE_CSP).not.toContain('allow-same-origin')
    expect(PACKAGE_CSP).not.toMatch(/connect-src|frame-src|worker-src/)
    expect(PACKAGE_CSP.split('; ')).toHaveLength(FRAME_CSP.split('; ').length)
  })
})
