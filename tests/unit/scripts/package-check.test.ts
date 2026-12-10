// Die Auswahl von Prüfskript und Programmpfad je System (technik/184), ohne Paket.
import { describe, expect, it } from 'vitest'
import { macProgramPath, packageCheckScript } from '../../../scripts/lib/package-check.mjs'

describe('packageCheckScript', () => {
  it('wählt je System das eigene Skript', () => {
    expect(packageCheckScript('win32')).toBe('check-win-package.mjs')
    expect(packageCheckScript('linux')).toBe('check-linux-package.mjs')
    expect(packageCheckScript('darwin')).toBe('check-mac-package.mjs')
  })

  it('kennt kein Skript für andere Systeme', () => {
    expect(packageCheckScript('freebsd')).toBeUndefined()
  })
})

describe('macProgramPath', () => {
  it('liegt in Contents/MacOS der App', () => {
    expect(macProgramPath('/x/Minimap.app')).toBe('/x/Minimap.app/Contents/MacOS/Minimap')
  })
})
