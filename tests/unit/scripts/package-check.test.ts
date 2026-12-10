// Die Auswahl des Programmpfads je System (technik/184), ohne Paket.
import { describe, expect, it } from 'vitest'
import { macProgramPath } from '../../../scripts/lib/package-check.mjs'

describe('macProgramPath', () => {
  it('liegt in Contents/MacOS der App', () => {
    expect(macProgramPath('/x/Minimap.app')).toBe('/x/Minimap.app/Contents/MacOS/Minimap')
  })
})
