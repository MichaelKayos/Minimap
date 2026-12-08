import { describe, expect, it } from 'vitest'
import { ARROWS } from '../../../../../../src/shared/canvas/model'
import { renderHtml } from '../render.testutil'
import CanvasMarkers from '../../../../../../src/renderer/src/components/canvas/CanvasMarkers.vue'

/** Der `<marker>` mit dieser id samt Inhalt. */
function marker(html: string, id: string): string {
  return html.match(new RegExp(`<marker id="${id}"[\\s\\S]*?</marker>`))?.[0] ?? ''
}

describe('CanvasMarkers', () => {
  it('zeichnet jede Pfeilspitze je Farbe einmal, mit eigener id und Farbe', async () => {
    const html = await renderHtml(CanvasMarkers, { uid: 'u', colors: [undefined, '#ff0000'] })
    expect(html.match(/<marker /g)).toHaveLength(2 * ARROWS.length)
    for (const arrow of ARROWS) {
      expect(marker(html, `u-${arrow}-default`)).toContain(`class="marker-${arrow} marker"`)
      expect(marker(html, `u-${arrow}-ff0000`)).toContain('style="--marker-color:#ff0000;"')
    }
    expect(marker(html, 'u-triangle-default')).toContain('style="--marker-color:var(--hidden);"')
  })

  it('setzt jede Spitze mit ihrer Form und Füllung, die stumpfe in die Mitte', async () => {
    const html = await renderHtml(CanvasMarkers, { uid: 'u', colors: [undefined] })
    const tip = (arrow: string) => marker(html, `u-${arrow}-default`)
    expect(tip('triangle')).toContain('<path d="M 0 0 L 10 5 L 0 10 Z" class="solid">')
    expect(tip('triangle-outline')).toContain('<path d="M 0.8 0.8 L 9.2 5 L 0.8 9.2 Z" class="outline">')
    expect(tip('thin-triangle')).toContain('<path d="M 0 2 L 10 5 L 0 8 Z" class="solid">')
    expect(tip('halved-triangle')).toContain('<path d="M 0 0 L 10 5 L 0 5 Z" class="solid">')
    expect(tip('diamond')).toContain('<path d="M 0 5 L 5 0 L 10 5 L 5 10 Z" class="solid">')
    expect(tip('diamond-outline')).toContain('<path d="M 0.8 5 L 5 0.8 L 9.2 5 L 5 9.2 Z" class="outline">')
    expect(tip('circle')).toContain('<circle cx="5" cy="5" r="4.2" class="solid">')
    expect(tip('circle-outline')).toContain('<circle cx="5" cy="5" r="3.8" class="outline">')
    expect(tip('blunt')).toContain('<path d="M 5 0 L 5 10" class="stroke">')
    expect(tip('blunt')).toContain('refX="5"')
    expect(tip('triangle')).toContain('refX="10"')
  })
})
