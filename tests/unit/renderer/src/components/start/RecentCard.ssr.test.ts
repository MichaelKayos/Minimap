import { describe, expect, it } from 'vitest'
import type { RecentEnvironment } from '../../../../../../src/shared/environment'
import RecentCard from '../../../../../../src/renderer/src/components/start/RecentCard.vue'
import { renderHtml } from '../render.testutil'

const environment = (extra: Partial<RecentEnvironment> = {}): RecentEnvironment =>
  ({ name: 'Projekt', path: 'C:\\Projekt', openedAt: 0, ...extra }) as RecentEnvironment

describe('RecentCard', () => {
  it('zeigt einen Ordner mit Zahl, Status und Zeit, zum Öffnen und Entfernen', async () => {
    const html = await renderHtml(RecentCard, {
      environment: environment(),
      overview: { count: 2, status: 'needs-you' }
    })
    expect(html).toMatch(
      /^<li>\n<button type="button" class="status-needs-you card" aria-busy="false" aria-keyshortcuts="Delete" data-entry>/
    )
    expect(html).toContain('<span class="name" title="Projekt">Projekt</span>')
    expect(html).toContain('<span class="path" title="C:\\Projekt">C:\\Projekt</span>')
    expect(html).toMatch(
      /<span class="card-details">\n<span>2 Sessions<\/span>\n<span class="state-word" title="[^"]+">\n<span class="status-dot" aria-hidden="true">\n<\/span>\n<span class="status-word">braucht dich<\/span>\n<\/span>\n<time datetime="1970-01-01T00:00:00.000Z"/
    )
    expect(html).toContain('<span class="forget-slot" aria-hidden="true">\n</span>\n<svg class="ui-icon arrow"')
    expect(html).toMatch(
      /<button type="button" class="button quiet forget" aria-label="[^"]*Projekt[^"]*" title="[^"]+">/
    )
  })

  it('zeigt ohne Übersicht nur die Zeit', async () => {
    const html = await renderHtml(RecentCard, { environment: environment() })
    expect(html).toMatch(/<span class="card-details">\n<time /)
    expect(html).toMatch(/^<li>\n<button type="button" class="card" /)
  })

  it('dreht beim Öffnen dieses Ordners und sperrt die Knöpfe', async () => {
    const html = await renderHtml(RecentCard, { environment: environment(), opening: 'C:\\Projekt' })
    expect(html).toMatch(/<button type="button" class="card" disabled aria-busy="true"/)
    expect(html).toContain('<span class="spinner" aria-hidden="true">')
    expect(html).toMatch(/class="button quiet forget" [^>]*disabled/)
  })

  it('bietet für einen fehlenden Ordner nur das Entfernen an', async () => {
    const html = await renderHtml(RecentCard, { environment: environment({ missing: true }) })
    expect(html).toMatch(/^<li>\n<div class="card missing">/)
    expect(html).toMatch(/<span class="card-details missing-note">[^<]+<\/span>/)
    expect(html).toMatch(
      /<button type="button" class="button remove-missing" data-entry>[^<]+<\/button>\n<\/div>\n<\/li>$/
    )
    expect(html).not.toContain('forget-slot')
  })
})
