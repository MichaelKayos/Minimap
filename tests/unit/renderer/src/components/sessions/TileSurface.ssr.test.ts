import { describe, expect, it } from 'vitest'
import { renderHtml } from '../render.testutil'
import TileSurface from '../../../../../../src/renderer/src/components/sessions/TileSurface.vue'

describe('TileSurface', () => {
  it('zeigt einen Schritt als Status', async () => {
    expect(await renderHtml(TileSurface, { text: 'Verbindet …', retry: false })).toBe(
      '<div class="surface" role="status">\n<p class="step">Verbindet …</p>\n</div>'
    )
  })

  it('zeigt einen Fehler als Meldung mit „Erneut versuchen“', async () => {
    expect(await renderHtml(TileSurface, { text: 'Gescheitert', retry: true })).toBe(
      '<div class="surface failed" role="alert">\n<p class="step">Gescheitert</p>\n<button type="button" class="button">Erneut versuchen</button>\n</div>'
    )
  })
})
