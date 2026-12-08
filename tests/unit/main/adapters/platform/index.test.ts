import { describe, expect, it } from 'vitest'
import { platformFor } from '../../../../../src/main/adapters/platform/index'
import { windowsPlatform } from '../../../../../src/main/adapters/platform/win32'

describe('platformFor', () => {
  it('wählt die Variante für Windows, macOS und Linux', () => {
    expect(platformFor('win32')).toBe(windowsPlatform)
    expect(platformFor('darwin').id).toBe('darwin')
    expect(platformFor('linux').id).toBe('linux')
  })

  it.each(['freebsd', 'aix'])('endet unter %s mit einer klaren Meldung', (id) => {
    expect(() => platformFor(id)).toThrow(`Minimap läuft nur unter macOS, Windows und Linux, nicht unter „${id}“.`)
  })
})
