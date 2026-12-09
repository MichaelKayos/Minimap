import { describe, expect, it, vi } from 'vitest'
import { renderHtml } from '../render.testutil'
import StartPage from '../../../../../../src/renderer/src/components/start/StartPage.vue'

vi.mock('../../../../../../src/renderer/src/app/api', () => ({
  api: { host: { id: 'win32' }, environments: { choose: () => {} } }
}))

/** Ohne DOM nur der Stand vor dem Laden: Die Karten zeigt `RecentCard.test.ts`. */
describe('StartPage', () => {
  it('lädt die Liste und zeigt Kopf, leere Hinweise und keine Karten', async () => {
    const html = await renderHtml(StartPage, {})
    expect(html).toContain('<main class="start">')
    expect(html).toMatch(
      /<button type="button" class="button primary open" title="[^"]+" aria-keyshortcuts="Control\+Shift\+O">/
    )
    expect(html).toContain('<div class="notices">\n</div>')
    expect(html).toMatch(/<div class="section-head">\n<h2 id="recent-heading">[^<]+<\/h2>\n<\/div>/)
    expect(html).toMatch(/<p class="loading-notice" role="status">[\s\S]*<\/p>\n<\/main>$/)
    expect(html).not.toContain('class="cards"')
  })
})
