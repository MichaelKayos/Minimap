import { join } from 'node:path'
import { pathToFileURL } from 'node:url'
import { describe, expect, it } from 'vitest'
import { appPageMatcher } from '../../../../../src/main/adapters/electron/app-page'

const index = join(process.cwd(), 'out', 'renderer', 'index.html')
const page = pathToFileURL(index).href

describe('Seite der App (A12)', () => {
  it('erkennt die index.html aus dem Paket, auch mit Anker', () => {
    const isAppPage = appPageMatcher(index, undefined)
    expect(isAppPage(page)).toBe(true)
    expect(isAppPage(`${page}#/start`)).toBe(true)
    expect(isAppPage(page.toUpperCase().replace('FILE:', 'file:'))).toBe(true)
  })

  it('weist andere Dateien, fremde Adressen und Kaputtes ab', () => {
    const isAppPage = appPageMatcher(index, undefined)
    expect(isAppPage(pathToFileURL(join(process.cwd(), 'README.md')).href)).toBe(false)
    expect(isAppPage('https://example.com/index.html')).toBe(false)
    expect(isAppPage('http://localhost:5173/')).toBe(false)
    expect(isAppPage('about:blank')).toBe(false)
    expect(isAppPage('kein Link')).toBe(false)
  })

  it('erkennt beim Entwickeln den Dev-Server, nur ihn', () => {
    const isAppPage = appPageMatcher(index, 'http://localhost:5173/')
    expect(isAppPage('http://localhost:5173/')).toBe(true)
    expect(isAppPage('http://localhost:5174/')).toBe(false)
    expect(isAppPage(page)).toBe(true)
  })
})
