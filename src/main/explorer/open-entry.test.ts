import { describe, expect, it, vi } from 'vitest'
import { startsProgram } from './open-entry'

vi.mock('electron', () => ({ BrowserWindow: { fromWebContents: () => null }, shell: {} }))

describe('Programme vor dem Öffnen erkennen (A11)', () => {
  it('unter Windows', () => {
    for (const name of ['setup.exe', 'run.BAT', 'x.cmd', 'y.com', 'Link.lnk', 'a.js', 'b.vbs', 'c.ps1', 'd.msi', 'e.scr']) {
      expect(startsProgram('win32', `C:\\p\\${name}`), name).toBe(true)
    }
    expect(startsProgram('win32', 'C:\\p\\notiz.txt', 'C:\\p\\bild.png')).toBe(false)
    expect(startsProgram('win32', 'C:\\p\\start.sh')).toBe(false)
  })

  it('unter macOS', () => {
    for (const name of ['los.command', 'Rechner.app', 'build.sh']) {
      expect(startsProgram('darwin', `/p/${name}`), name).toBe(true)
    }
    expect(startsProgram('darwin', '/p/setup.exe')).toBe(false)
  })

  it('prüft Verweis und Ziel', () => {
    expect(startsProgram('win32', 'C:\\p\\harmlos.txt', 'C:\\p\\boese.bat')).toBe(true)
    expect(startsProgram('win32', 'C:\\p\\harmlos.txt', undefined)).toBe(false)
  })
})
