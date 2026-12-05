import { describe, expect, it, vi } from 'vitest'
import { startsProgram, type OpenTarget } from './open-entry'

vi.mock('electron', () => ({ BrowserWindow: { fromWebContents: () => null }, shell: {} }))

const file = (path: string, executable = false): OpenTarget => ({ path, folder: false, executable })
const folder = (path: string): OpenTarget => ({ path, folder: true, executable: true })

describe('Programme vor dem Öffnen erkennen (A11)', () => {
  it('fragt unter Windows bei allem, was kein Dokument ist', () => {
    const programs = ['setup.exe', 'run.BAT', 'x.cmd', 'Link.lnk', 'a.js', 'b.vbs', 'c.ps1', 'd.msi',
      'readme.hta', 'x.wsf', 'x.jse', 'x.vbe', 'x.cpl', 'x.msc', 'x.pif', 'x.application', 'x.appref-ms',
      'x.settingcontent-ms', 'link.url', 'tool.py', 'LICENSE', 'docm.docm']
    for (const name of programs) expect(startsProgram('win32', file(`C:\\p\\${name}`)), name).toBe(true)
  })

  it('öffnet Dokumente, Bilder und Ordner ohne Rückfrage', () => {
    for (const name of ['notiz.txt', 'bild.PNG', 'plan.pdf', 'daten.json', 'film.mp4', 'brief.docx']) {
      expect(startsProgram('win32', file(`C:\\p\\${name}`)), name).toBe(false)
      expect(startsProgram('darwin', file(`/p/${name}`)), name).toBe(false)
    }
    expect(startsProgram('win32', folder('C:\\p\\docs'))).toBe(false)
    expect(startsProgram('darwin', folder('/p/.git'))).toBe(false)
  })

  it('fragt unter macOS bei Programmen, Bündeln und ausführbaren Dateien', () => {
    for (const name of ['los.command', 'build.sh', 'x.terminal', 'x.tool', 'x.pkg', 'x.webloc', 'skript']) {
      expect(startsProgram('darwin', file(`/p/${name}`)), name).toBe(true)
    }
    expect(startsProgram('darwin', folder('/p/Rechner.app'))).toBe(true)
    expect(startsProgram('darwin', folder('/p/Ablauf.workflow'))).toBe(true)
    // Ein Dokument mit Ausführungsrecht führt Terminal aus; unter Windows zählt das Recht nicht.
    expect(startsProgram('darwin', file('/p/notiz.txt', true))).toBe(true)
    expect(startsProgram('win32', file('C:\\p\\notiz.txt', true))).toBe(false)
  })

  it('prüft Verweis und Ziel', () => {
    expect(startsProgram('win32', file('C:\\p\\harmlos.txt'), file('C:\\p\\boese.bat'))).toBe(true)
    expect(startsProgram('win32', file('C:\\p\\boese.lnk'), file('C:\\p\\harmlos.txt'))).toBe(true)
    expect(startsProgram('win32', file('C:\\p\\harmlos.txt'), undefined)).toBe(false)
  })
})
