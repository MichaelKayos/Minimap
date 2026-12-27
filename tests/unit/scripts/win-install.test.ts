// Die Installation des Windows-Pakets im Workflow (release-workflow/02, 03): Eintrag in der Registry lesen, Urteile, ohne Windows.
import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import {
  installProblems,
  minimapUninstall,
  nothingLeft,
  nsisGuid,
  quietUninstall,
  uninstallEntries,
  uninstallKeyProblems,
  uninstallProblems
} from '../../../scripts/lib/win-install.mjs'

const programs = 'C:\\Users\\runneradmin\\AppData\\Local\\Programs\\minimap'
/** So gibt `reg query HKCU\...\Uninstall /s` zwei Einträge aus. */
const output = [
  '',
  'HKEY_CURRENT_USER\\Software\\Microsoft\\Windows\\CurrentVersion\\Uninstall\\Andere App',
  '    DisplayName    REG_SZ    Minimapper',
  '',
  'HKEY_CURRENT_USER\\Software\\Microsoft\\Windows\\CurrentVersion\\Uninstall\\5e167e24-beed-4df1-9fdd-b21e08121f7b',
  '    DisplayName    REG_SZ    Minimap 0.1.0-ci.3',
  `    UninstallString    REG_SZ    "${programs}\\Uninstall Minimap.exe" /currentuser`,
  `    QuietUninstallString    REG_SZ    "${programs}\\Uninstall Minimap.exe" /currentuser /S`,
  '    EstimatedSize    REG_DWORD    0x3a000',
  '    Comments    REG_SZ    ',
  ''
].join('\r\n')

describe('uninstallEntries', () => {
  it('liest Schlüssel und Werte, auch mit Leerzeichen im Namen und leerem Wert', () => {
    const entries = uninstallEntries(output)
    expect(entries).toHaveLength(2)
    expect(entries[0]).toEqual({
      key: 'HKEY_CURRENT_USER\\Software\\Microsoft\\Windows\\CurrentVersion\\Uninstall\\Andere App',
      values: { DisplayName: 'Minimapper' }
    })
    expect(entries[1]?.values).toMatchObject({ DisplayName: 'Minimap 0.1.0-ci.3', Comments: '' })
  })

  it('gibt für eine leere Ausgabe keinen Eintrag', () => {
    expect(uninstallEntries('')).toEqual([])
  })
})

describe('minimapUninstall', () => {
  it('findet den Eintrag von Minimap an seinem Anzeigenamen, nicht an einem ähnlichen', () => {
    expect(minimapUninstall(uninstallEntries(output))?.values['DisplayName']).toBe('Minimap 0.1.0-ci.3')
    expect(minimapUninstall(uninstallEntries(output).slice(0, 1))).toBeUndefined()
  })
})

describe('quietUninstall', () => {
  it('nimmt den stillen Aufruf aus der Registry und den Programmordner daraus', () => {
    const entry = minimapUninstall(uninstallEntries(output))
    expect(quietUninstall(entry)).toEqual({
      program: `${programs}\\Uninstall Minimap.exe`,
      args: ['/currentuser', '/S'],
      dir: programs
    })
  })

  it('ergänzt /S, wenn nur der normale Aufruf eingetragen ist', () => {
    const entry = { key: 'k', values: { UninstallString: `"${programs}\\Uninstall Minimap.exe" /currentuser` } }
    expect(quietUninstall(entry)).toMatchObject({ args: ['/currentuser', '/S'] })
  })

  it('meldet einen Eintrag ohne lesbaren Aufruf', () => {
    expect(quietUninstall({ key: 'k', values: {} })).toEqual({ problem: expect.stringContaining('k') })
    expect(quietUninstall(undefined)).toEqual({ problem: expect.stringContaining('Registry') })
  })
})

describe('installProblems', () => {
  it('verlangt den Eintrag im Startmenü und keine Verknüpfung auf dem Schreibtisch', () => {
    expect(installProblems({ startMenu: true, desktop: false })).toEqual([])
    expect(installProblems({ startMenu: false, desktop: true })).toEqual([
      expect.stringContaining('Startmenü'),
      expect.stringContaining('Schreibtisch')
    ])
  })
})

describe('nothingLeft', () => {
  it('ist erst fertig, wenn auch der Eintrag in der Registry nach dem Programmordner weg ist', () => {
    expect(nothingLeft({ dirLeft: false, entryLeft: false, startMenuLeft: false })).toBe(true)
    expect(nothingLeft({ dirLeft: false, entryLeft: true, startMenuLeft: false })).toBe(false)
    expect(nothingLeft({ dirLeft: true, entryLeft: false, startMenuLeft: false })).toBe(false)
    expect(nothingLeft({ dirLeft: false, entryLeft: false, startMenuLeft: true })).toBe(false)
  })
})

describe('uninstallProblems', () => {
  it('verlangt, dass Programmordner, Eintrag und Startmenü weg sind und Benutzerdaten bleiben', () => {
    const gone = { dirLeft: false, entryLeft: false, startMenuLeft: false }
    expect(uninstallProblems({ ...gone, userDataKept: true })).toEqual([])
    expect(uninstallProblems({ dirLeft: true, entryLeft: true, startMenuLeft: true, userDataKept: false })).toEqual([
      expect.stringContaining('Programmordner'),
      expect.stringContaining('Registry'),
      expect.stringContaining('Startmenü'),
      expect.stringContaining('Benutzerdaten')
    ])
  })
})

describe('nsisGuid', () => {
  it('liest die feste GUID aus electron-builder.yml', () => {
    const builder = readFileSync(new URL('../../../electron-builder.yml', import.meta.url), 'utf8')
    expect(nsisGuid(builder)).toEqual({ guid: '5e167e24-beed-4df1-9fdd-b21e08121f7b' })
  })

  it('meldet eine fehlende GUID und eine in geschweiften Klammern', () => {
    expect(nsisGuid('nsis:\n  oneClick: true\n')).toEqual({ problem: expect.stringContaining('nsis.guid') })
    expect(nsisGuid('appId: x\n')).toEqual({ problem: expect.stringContaining('nsis.guid') })
    expect(nsisGuid('nsis:\n  guid: "{5e167e24-beed-4df1-9fdd-b21e08121f7b}"\n')).toEqual({
      problem: expect.stringContaining('nsis.guid')
    })
  })
})

describe('uninstallKeyProblems', () => {
  const guid = '5e167e24-beed-4df1-9fdd-b21e08121f7b'

  it('nimmt den Eintrag unter der festen GUID an, auch in anderer Schreibweise', () => {
    const entry = minimapUninstall(uninstallEntries(output))
    expect(uninstallKeyProblems(entry, guid)).toEqual([])
    expect(uninstallKeyProblems(entry, guid.toUpperCase())).toEqual([])
  })

  it('meldet einen Eintrag unter einer aus der appId abgeleiteten GUID und einen fehlenden', () => {
    const derived = {
      key: 'HKEY_CURRENT_USER\\Software\\Microsoft\\Windows\\CurrentVersion\\Uninstall\\9e6e8a3a-0b2c',
      values: {}
    }
    expect(uninstallKeyProblems(derived, guid)).toEqual([expect.stringContaining(guid)])
    expect(uninstallKeyProblems(undefined, guid)).toEqual([expect.stringContaining(guid)])
  })
})
