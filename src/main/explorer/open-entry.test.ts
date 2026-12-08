import { mkdtemp, realpath, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { openEntry, startsProgram, type OpenTarget } from './open-entry'

const electron = vi.hoisted(() => ({
  shell: { openPath: vi.fn(), showItemInFolder: vi.fn() },
  showMessage: vi.fn()
}))
vi.mock('electron', () => ({ shell: electron.shell }))
vi.mock('../windows', () => ({ windowRefOf: () => null }))
vi.mock('../message-box', () => ({ showMessage: electron.showMessage }))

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

describe('Rückfrage vor „Im Standardprogramm öffnen“ (A11)', () => {
  let environment: string
  beforeEach(async () => {
    vi.clearAllMocks()
    electron.shell.openPath.mockResolvedValue('')
    environment = await realpath(await mkdtemp(join(tmpdir(), 'minimap-open-entry-')))
    await writeFile(join(environment, 'start18.bat'), '@echo off')
    await writeFile(join(environment, 'notiz.txt'), 'Hallo')
  })
  afterEach(() => rm(environment, { recursive: true, force: true }))

  it('fragt bei einer .bat mit Text, Knöpfen in fester Reihenfolge, „Im Ordner zeigen“ als Vorgabe', async () => {
    electron.showMessage.mockResolvedValue(2)
    await openEntry(environment, 'start18.bat', 'win32', null)
    expect(electron.showMessage).toHaveBeenCalledOnce()
    const [window, options] = electron.showMessage.mock.calls[0]!
    expect(window).toBeNull()
    expect(options.message).toBe('„start18.bat“ kann ein Programm starten. Trotzdem öffnen?')
    expect(options.buttons).toEqual(['Im Datei-Explorer zeigen', 'Öffnen', 'Abbrechen'])
    expect(options.defaultId).toBe(0)
    expect(options.cancelId).toBe(2)
  })

  it('nennt unter macOS den Finder', async () => {
    electron.showMessage.mockResolvedValue(2)
    await openEntry(environment, 'start18.bat', 'darwin', null)
    expect(electron.showMessage.mock.calls[0]![1].buttons[0]).toBe('Im Finder zeigen')
  })

  it('Abbrechen startet nichts und zeigt nichts', async () => {
    electron.showMessage.mockResolvedValue(2)
    expect(await openEntry(environment, 'start18.bat', 'win32', null)).toBeUndefined()
    expect(electron.shell.openPath).not.toHaveBeenCalled()
    expect(electron.shell.showItemInFolder).not.toHaveBeenCalled()
  })

  it('die Vorgabe zeigt die Datei im Ordner, statt sie zu starten', async () => {
    electron.showMessage.mockResolvedValue(0)
    expect(await openEntry(environment, 'start18.bat', 'win32', null)).toBeUndefined()
    expect(electron.shell.showItemInFolder).toHaveBeenCalledWith(join(environment, 'start18.bat'))
    expect(electron.shell.openPath).not.toHaveBeenCalled()
  })

  it('erst „Öffnen“ startet sie', async () => {
    electron.showMessage.mockResolvedValue(1)
    await openEntry(environment, 'start18.bat', 'win32', null)
    expect(electron.shell.openPath).toHaveBeenCalledWith(join(environment, 'start18.bat'))
    expect(electron.shell.showItemInFolder).not.toHaveBeenCalled()
  })

  it('ein Dokument öffnet ohne Rückfrage', async () => {
    await openEntry(environment, 'notiz.txt', 'win32', null)
    expect(electron.showMessage).not.toHaveBeenCalled()
    expect(electron.shell.openPath).toHaveBeenCalledWith(join(environment, 'notiz.txt'))
  })
})
