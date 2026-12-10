import { absolutePath, type AbsolutePath, entryPath } from '@src/shared/brands'
import { mkdtemp, realpath, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { fakeSystemHost } from '../../fake-system-host'
import { openEntry } from '@src/main/explorer/open-entry'
import { startsProgram, type OpenTarget } from '@src/shared/explorer/explorer-open'
import { environmentFiles } from '@src/main/adapters/node-files/text-files'

const system = fakeSystemHost()
const { dialog, shell } = system

const file = (path: string, executable = false): OpenTarget => ({ path, folder: false, executable })
const folder = (path: string): OpenTarget => ({ path, folder: true, executable: true })

describe('Programme vor dem Öffnen erkennen (A11)', () => {
  it('fragt unter Windows bei allem, was kein Dokument ist', () => {
    const programs = [
      'setup.exe',
      'run.BAT',
      'x.cmd',
      'Link.lnk',
      'a.js',
      'b.vbs',
      'c.ps1',
      'd.msi',
      'readme.hta',
      'x.wsf',
      'x.jse',
      'x.vbe',
      'x.cpl',
      'x.msc',
      'x.pif',
      'x.application',
      'x.appref-ms',
      'x.settingcontent-ms',
      'link.url',
      'tool.py',
      'LICENSE',
      'docm.docm'
    ]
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
  let environment: AbsolutePath
  beforeEach(async () => {
    vi.clearAllMocks()
    shell.openPath.mockResolvedValue(null)
    environment = absolutePath(await realpath(await mkdtemp(join(tmpdir(), 'minimap-open-entry-'))))
    await writeFile(join(environment, 'start18.bat'), '@echo off')
    await writeFile(join(environment, 'notiz.txt'), 'Hallo')
  })
  afterEach(() => rm(environment, { recursive: true, force: true }))

  it('fragt bei einer .bat mit Text, Knöpfen in fester Reihenfolge, „Im Ordner zeigen“ als Vorgabe', async () => {
    dialog.message.mockResolvedValue(2)
    await openEntry({ files: environmentFiles, host: 'win32', system }, environment, entryPath('start18.bat'), null)
    expect(dialog.message).toHaveBeenCalledOnce()
    const [page, options] = dialog.message.mock.calls[0]!
    expect(page).toBeNull()
    expect(options.message).toBe('„start18.bat“ kann ein Programm starten. Trotzdem öffnen?')
    expect(options.buttons).toEqual(['Im Datei-Explorer zeigen', 'Öffnen', 'Abbrechen'])
    expect(options.defaultId).toBe(0)
    expect(options.cancelId).toBe(2)
  })

  it('nennt unter macOS den Finder', async () => {
    dialog.message.mockResolvedValue(2)
    await openEntry({ files: environmentFiles, host: 'darwin', system }, environment, entryPath('start18.bat'), null)
    expect(dialog.message.mock.calls[0]![1].buttons?.[0]).toBe('Im Finder zeigen')
  })

  it('Abbrechen startet nichts und zeigt nichts', async () => {
    dialog.message.mockResolvedValue(2)
    expect(
      await openEntry({ files: environmentFiles, host: 'win32', system }, environment, entryPath('start18.bat'), null)
    ).toBeUndefined()
    expect(shell.openPath).not.toHaveBeenCalled()
    expect(shell.reveal).not.toHaveBeenCalled()
  })

  it('die Vorgabe zeigt die Datei im Ordner, statt sie zu starten', async () => {
    dialog.message.mockResolvedValue(0)
    expect(
      await openEntry({ files: environmentFiles, host: 'win32', system }, environment, entryPath('start18.bat'), null)
    ).toBeUndefined()
    expect(shell.reveal).toHaveBeenCalledWith(join(environment, 'start18.bat'))
    expect(shell.openPath).not.toHaveBeenCalled()
  })

  it('erst „Öffnen“ startet sie', async () => {
    dialog.message.mockResolvedValue(1)
    await openEntry({ files: environmentFiles, host: 'win32', system }, environment, entryPath('start18.bat'), null)
    expect(shell.openPath).toHaveBeenCalledWith(join(environment, 'start18.bat'))
    expect(shell.reveal).not.toHaveBeenCalled()
  })

  it('ein Dokument öffnet ohne Rückfrage', async () => {
    await openEntry({ files: environmentFiles, host: 'win32', system }, environment, entryPath('notiz.txt'), null)
    expect(dialog.message).not.toHaveBeenCalled()
    expect(shell.openPath).toHaveBeenCalledWith(join(environment, 'notiz.txt'))
  })
})
