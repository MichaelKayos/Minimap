import { describe, expect, it } from 'vitest'
import { platformFor } from './index'
import { windowsPlatform } from './windows'

describe('platformFor', () => {
  it('wählt die Variante für Windows und macOS', () => {
    expect(platformFor('win32')).toBe(windowsPlatform)
    expect(platformFor('darwin').id).toBe('darwin')
  })

  it.each(['linux', 'freebsd'])('endet unter %s mit einer klaren Meldung', (id) => {
    expect(() => platformFor(id)).toThrow(`Minimap läuft nur unter macOS und Windows, nicht unter „${id}“.`)
  })
})
