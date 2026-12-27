// Der Paketbau im Workflow (release-workflow/02, 06): Version, Aufruf, Name und Fund des Pakets, ohne Bau.
import { describe, expect, it } from 'vitest'
import {
  builderArgs,
  builtPackage,
  ciOutputs,
  ciVersion,
  packageFileName,
  parseCiArgs,
  runKind
} from '../../../scripts/lib/ci-package.mjs'

describe('ciVersion', () => {
  it('hängt die Laufnummer an die Version aus package.json', () => {
    expect(ciVersion('0.1.0', '12')).toEqual({ version: '0.1.0-ci.12' })
    expect(ciVersion('0.3.0-beta.1', 7)).toEqual({ version: '0.3.0-beta.1-ci.7' })
  })

  it('schreibt die Laufnummer ohne führende Nullen', () => {
    expect(ciVersion('0.1.0', '007')).toEqual({ version: '0.1.0-ci.7' })
  })

  it('weist eine Laufnummer zurück, die keine ganze Zahl ist', () => {
    for (const run of ['', 'abc', '1.5', '-3', '12 ', undefined])
      expect(ciVersion('0.1.0', run)).toEqual({ problem: expect.stringContaining('Laufnummer') })
  })

  it('weist eine Version aus package.json zurück, die kein SemVer ist', () => {
    expect(ciVersion('eins', '3')).toEqual({ problem: expect.stringContaining('package.json') })
  })
})

describe('ciVersion für eine Beta (release-workflow/06)', () => {
  it('hängt -beta.<Lauf> an die Version aus package.json', () => {
    expect(ciVersion('0.1.0', '7', 'beta')).toEqual({ version: '0.1.0-beta.7' })
    expect(ciVersion('0.1.0', '7', 'ci')).toEqual({ version: '0.1.0-ci.7' })
  })

  it('weist eine Version aus package.json mit Vorabteil und eine unbekannte Art zurück', () => {
    expect(ciVersion('0.3.0-beta.1', '7', 'beta')).toEqual({ problem: expect.stringContaining('Vorabteil') })
    expect(ciVersion('0.1.0', '7', 'rc')).toEqual({ problem: expect.stringContaining('Art') })
  })
})

describe('runKind', () => {
  it('kennt Test-Build und Beta-Release; ohne Eingabe ist es ein Test-Build', () => {
    expect(runKind('Test-Build')).toEqual({ kind: 'ci' })
    expect(runKind('Beta-Release')).toEqual({ kind: 'beta' })
    expect(runKind('')).toEqual({ kind: 'ci' })
    expect(runKind(undefined)).toEqual({ kind: 'ci' })
  })

  it('weist eine andere Art zurück, auch einen Namen aus dem Prototyp', () => {
    for (const art of ['Release', 'beta-release', 'toString'])
      expect(runKind(art)).toEqual({ problem: expect.stringContaining(art) })
  })
})

describe('ciOutputs', () => {
  it('gibt für einen Test-Build Art, Version, Basis, Lauf, kurzen SHA und Titel für $GITHUB_OUTPUT aus', () => {
    expect(ciOutputs('0.1.0', '12', 'abc1234def5678')).toEqual({
      text: [
        'kind=ci',
        'version=0.1.0-ci.12',
        'base=0.1.0',
        'run=12',
        'sha=abc1234',
        'title=Minimap 0.1.0 Test-Build 12 (abc1234)',
        ''
      ].join('\n')
    })
  })

  it('gibt für eine Beta Version und Titel nach Entscheidung 21 aus', () => {
    expect(ciOutputs('0.1.0', '007', '9da0949f00ba4', 'Beta-Release')).toEqual({
      text: [
        'kind=beta',
        'version=0.1.0-beta.7',
        'base=0.1.0',
        'run=7',
        'sha=9da0949',
        'title=Minimap 0.1.0 Beta 7 (9da0949)',
        ''
      ].join('\n')
    })
  })

  it('reicht die Meldung einer falschen Laufnummer und Art durch und weist einen falschen Commit zurück', () => {
    expect(ciOutputs('0.1.0', 'x', 'abc1234')).toEqual({ problem: expect.stringContaining('Laufnummer') })
    expect(ciOutputs('0.1.0', '1', 'abc1234', 'Release')).toEqual({ problem: expect.stringContaining('Art') })
    expect(ciOutputs('0.1.0', '1', undefined)).toEqual({ problem: expect.stringContaining('Commit') })
    expect(ciOutputs('0.1.0', '1', 'main')).toEqual({ problem: expect.stringContaining('Commit') })
  })
})

describe('parseCiArgs', () => {
  it('nimmt Version, kurzen SHA und Zielordner', () => {
    expect(parseCiArgs(['--version', '0.1.0-ci.3', '--sha', 'abc1234', '--out', 'x/y'])).toEqual({
      version: '0.1.0-ci.3',
      sha: 'abc1234',
      out: 'x/y'
    })
  })

  it('nimmt ohne --out den Standardordner', () => {
    expect(parseCiArgs(['--version', '0.1.0-ci.3', '--sha', 'abc1234'])).toMatchObject({ out: 'artifacts/pakete' })
  })

  it('weist eine Version und einen SHA zurück, die fehlen oder nicht in einen Dateinamen passen', () => {
    expect(parseCiArgs(['--sha', 'abc'])).toEqual({ problem: expect.stringContaining('Version') })
    expect(parseCiArgs(['--version', '0.1.0 ci', '--sha', 'abc'])).toEqual({
      problem: expect.stringContaining('Version')
    })
    expect(parseCiArgs(['--version', '0.1.0-ci.1', '--sha', 'ab/c'])).toEqual({
      problem: expect.stringContaining('SHA')
    })
    expect(parseCiArgs(['--version', '0.1.0-ci.1'])).toEqual({ problem: expect.stringContaining('SHA') })
  })

  it('weist unbekannte und leere Angaben zurück, auch das frühere --run', () => {
    expect(parseCiArgs(['--sha', 'abc', '--fast'])).toEqual({ problem: expect.stringContaining('--fast') })
    expect(parseCiArgs(['--run', '3'])).toEqual({ problem: expect.stringContaining('--run') })
    expect(parseCiArgs(['--sha'])).toEqual({ problem: expect.stringContaining('--sha') })
  })
})

describe('builderArgs', () => {
  it('baut je System nur das Paket zum Installieren, mit gesetzter Version und ohne Veröffentlichen', () => {
    const common = ['--publish', 'never', '-c.extraMetadata.version=0.1.0-ci.3']
    expect(builderArgs('win32', '0.1.0-ci.3')).toEqual(['--win', 'nsis', '--x64', ...common])
    expect(builderArgs('darwin', '0.1.0-ci.3')).toEqual(['--mac', 'zip', '--arm64', ...common])
    expect(builderArgs('linux', '0.1.0-ci.3')).toEqual(['--linux', 'AppImage', '--x64', ...common])
  })

  it('kennt kein anderes System', () => {
    expect(builderArgs('freebsd', '0.1.0')).toBeUndefined()
  })
})

describe('packageFileName', () => {
  it('nennt Version und kurzen SHA, ohne Leerzeichen', () => {
    expect(packageFileName('win32', '0.1.0-ci.3', 'abc1234')).toBe('Minimap-Setup-0.1.0-ci.3-abc1234-x64.exe')
    expect(packageFileName('darwin', '0.1.0-ci.3', 'abc1234')).toBe('Minimap-0.1.0-ci.3-abc1234-arm64-mac.zip')
    expect(packageFileName('linux', '0.1.0-ci.3', 'abc1234')).toBe('Minimap-0.1.0-ci.3-abc1234-x86_64.AppImage')
  })
})

describe('builtPackage', () => {
  const dist = [
    'Minimap Setup 0.1.0-ci.3.exe',
    'Minimap Setup 0.1.0-ci.3.exe.blockmap',
    '__uninstaller-nsis-minimap.exe',
    'Minimap-0.1.0-ci.3-arm64-mac.zip',
    'Minimap-0.1.0-ci.3.AppImage',
    'Minimap-0.1.0-ci.31.AppImage',
    'builder-debug.yml'
  ]

  it('findet das Paket des Systems mit genau dieser Version', () => {
    expect(builtPackage(dist, 'win32', '0.1.0-ci.3')).toEqual({ name: 'Minimap Setup 0.1.0-ci.3.exe' })
    expect(builtPackage(dist, 'darwin', '0.1.0-ci.3')).toEqual({ name: 'Minimap-0.1.0-ci.3-arm64-mac.zip' })
    expect(builtPackage(dist, 'linux', '0.1.0-ci.3')).toEqual({ name: 'Minimap-0.1.0-ci.3.AppImage' })
  })

  it('meldet ein fehlendes und ein mehrdeutiges Paket', () => {
    expect(builtPackage(dist, 'linux', '0.1.0-ci.4')).toEqual({ problem: expect.stringContaining('kein') })
    expect(builtPackage([...dist, 'Minimap-0.1.0-ci.3-x86_64.AppImage'], 'linux', '0.1.0-ci.3')).toEqual({
      problem: expect.stringContaining('mehrere')
    })
  })
})
