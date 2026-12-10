import { join } from 'node:path'
import { pathToFileURL } from 'node:url'
import { describe, expect, it } from 'vitest'
import { appPageMatcher } from '@src/main/adapters/electron/app-page'

const page = 'app://minimap/index.html'

describe('Seite der App (A12)', () => {
  it('erkennt die index.html über das Schema app://, auch mit Anker (technik/181)', () => {
    const isAppPage = appPageMatcher(undefined)
    expect(isAppPage(page)).toBe(true)
    expect(isAppPage(`${page}#/start`)).toBe(true)
    expect(isAppPage(`${page}?sprache=de`)).toBe(true)
  })

  it('weist andere Dateien, file://, fremde Adressen und Kaputtes ab', () => {
    const isAppPage = appPageMatcher(undefined)
    expect(isAppPage('app://minimap/anderes.html')).toBe(false)
    expect(isAppPage('app://fremd/index.html')).toBe(false)
    expect(isAppPage(pathToFileURL(join(process.cwd(), 'out', 'renderer', 'index.html')).href)).toBe(false)
    expect(isAppPage('https://example.com/index.html')).toBe(false)
    expect(isAppPage('http://localhost:5173/')).toBe(false)
    expect(isAppPage('about:blank')).toBe(false)
    expect(isAppPage('kein Link')).toBe(false)
  })

  it('erkennt beim Entwickeln den Dev-Server, nur ihn', () => {
    const isAppPage = appPageMatcher('http://localhost:5173/')
    expect(isAppPage('http://localhost:5173/')).toBe(true)
    expect(isAppPage('http://localhost:5174/')).toBe(false)
    expect(isAppPage(page)).toBe(true)
  })
})
