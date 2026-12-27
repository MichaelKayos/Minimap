import { describe, expect, it } from 'vitest'
import type { CanvasFilePreview } from '@src/shared/contract/canvas'
import { imageOf } from '@src/renderer/src/canvas/images'

describe('Bildadresse der Canvas', () => {
  it('nimmt die Adresse des aktuellen Knotens auch für einen Gruppenhintergrund', () => {
    const files: Record<string, CanvasFilePreview> = {
      'a.png': { path: 'a.png', preview: { kind: 'image', url: 'minimap-image://a/' } },
      'b.md': { path: 'b.md', preview: { kind: 'text', text: 'b', truncated: false, hash: 'h' } }
    }
    expect(imageOf(files, 'a.png')).toBe('minimap-image://a/')
    expect(imageOf(files, 'b.md')).toBeUndefined()
    expect(imageOf(files, 'c.png')).toBeUndefined()
  })
})
