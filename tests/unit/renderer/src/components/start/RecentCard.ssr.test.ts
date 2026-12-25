import { describe, expect, it } from 'vitest'
import type { RecentEnvironment } from '@src/shared/environment'
import RecentCard from '@src/renderer/src/components/start/RecentCard.vue'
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
    expect(html).toContain('<span class="name truncate" title="Projekt">Projekt</span>')
    expect(html).toContain('<span class="path truncate" title="C:\\Projekt">C:\\Projekt</span>')
    expect(html).toMatch(
      /<span class="card-details">\n<span>2 Sessions<\/span>\n<span class="state-word status-label" title="[^"]+">\n<span class="status-dot" aria-hidden="true">\n<\/span>\n<span class="status-word">braucht dich<\/span>\n<\/span>\n<time datetime="1970-01-01T00:00:00.000Z"/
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
    expect(html).toMatch(/<span class="card-details">\n<span class="missing-note">[^<]+<\/span>/)
    expect(html).toMatch(
      /<button type="button" class="button remove-missing" data-entry>[^<]+<\/button>\n<\/div>\n<\/li>$/
    )
    expect(html).not.toContain('forget-slot')
  })

  describe('Sandbox-Projekt (sandbox-projekt/03)', () => {
    const counts = (total: number) => ({ commits: 0, stashes: 0, files: total, drafts: 0, worktrees: 0, total })
    /** Die Angaben der Karte als Wörter. */
    const details = async (props: object) => {
      const html = await renderHtml(RecentCard, { environment: environment({ sandbox: true }), ...props })
      const line = html.slice(html.indexOf('class="card-details"')).split('<time')[0] ?? ''
      return [...line.matchAll(/>([^<>\n]+)</g)].map(([, word]) => word)
    }

    it('trägt den Chip, auch bevor die Änderungen da sind', async () => {
      expect(await details({})).toEqual(['Sandbox'])
    })

    it.each<[string, object, string]>([
      ['keine', counts(0), 'Unverändert'],
      ['eine', counts(1), '1 Änderung'],
      ['mehrere', counts(3), '3 Änderungen'],
      ['nicht lesbar', { reason: 'unknown' }, 'Änderungen unbekannt']
    ])('sagt die Änderungen als Wort: %s', async (_name, changes, word) => {
      expect(await details({ changes })).toEqual(['Sandbox', word])
    })

    it('nennt Worktrees einzeln, wie die Rückfragen', async () => {
      const changes = { ...counts(3), files: 2, worktrees: 1 }
      expect(await details({ changes })).toEqual(['Sandbox', '2 Änderungen', '1 Worktree'])
    })

    it('steht vor Zahl und Status der Sessions, die Änderungen dahinter', async () => {
      expect(await details({ changes: counts(2), overview: { count: 1, status: 'running' } })).toEqual([
        'Sandbox',
        '1 Session',
        'läuft',
        '2 Änderungen'
      ])
    })

    it('bietet „Sandbox löschen …“ neben ✕, ein gewöhnlicher Ordner nicht (sandbox-projekt/08)', async () => {
      const html = await renderHtml(RecentCard, { environment: environment({ sandbox: true }) })
      expect(html).toMatch(
        /class="button quiet forget remove" aria-label="Projekt löschen …" title="Sandbox löschen …">/
      )
      expect(await renderHtml(RecentCard, { environment: environment() })).not.toContain('löschen')
    })

    it.each([
      ['removing', 'Wird gelöscht …'],
      ['moving', 'Wird verschoben …']
    ])('nennt als Wort, was Minimap gerade mit ihr tut: %s', async (doing, word) => {
      const orphan = { path: 'C:\\Projekt', name: 'Projekt', createdAt: 0 }
      for (const props of [{ doing }, { doing, orphan, changes: counts(2) }]) {
        const html = await renderHtml(RecentCard, { environment: environment({ sandbox: true }), ...props })
        expect(html).toContain(`<span class="doing">${word}</span>`)
        expect(html).toContain('aria-busy="true"')
        // Eine Live-Region im Knopf der Karte läse nicht jeder Vorleser vor; sie steht auf der Seite.
        expect(html).not.toContain('role="status"')
      }
    })

    it('sagt, dass sie gerade gelöscht wird, und lässt sich so lange nicht öffnen', async () => {
      const props = { environment: environment({ sandbox: true }), doing: 'removing', changes: counts(2) }
      expect(await details(props)).toEqual(['Sandbox', 'Wird gelöscht …'])
      const html = await renderHtml(RecentCard, props)
      expect(html).toMatch(/<button type="button" class="card" disabled aria-busy="true"/)
      expect(html.match(/ disabled/g)).toHaveLength(3)
    })

    it('öffnet nichts, wenn ihr Ordner fehlt', async () => {
      const html = await renderHtml(RecentCard, { environment: environment({ sandbox: true, missing: true }) })
      expect(html).toMatch(/^<li>\n<div class="card missing">/)
      expect(html).toContain('Sandbox</span>')
      expect(html).not.toContain('Unverändert')
    })
  })
})
