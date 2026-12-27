// Bausteine der Live-Prüfung (`npm run live`): reine Auswertung, ohne App und Playwright.
import { describe, expect, it } from 'vitest'
import { resolve } from 'node:path'
import {
  attachedSessions,
  devArgs,
  filmOptions,
  liveRoot,
  parseCimJson,
  parseLiveArgs,
  parsePs,
  pngWidth,
  seedProfile,
  sheetColumns,
  sheetGrid,
  startOptions
} from '../../../scripts/lib/live-app.mjs'

describe('parseLiveArgs', () => {
  it('trennt Befehl, Wörter und Schalter', () => {
    expect(parseLiveArgs(['width', 'header.bar', '520', '--selector=.x', '--real'])).toEqual({
      command: 'width',
      words: ['header.bar', '520'],
      flags: { selector: '.x', real: true }
    })
  })

  it('ohne Befehl gilt die Hilfe', () => {
    expect(parseLiveArgs([]).command).toBe('help')
  })
})

describe('seedProfile', () => {
  it('öffnet den Ordner als zuletzt benutzte Umgebung, ohne Einrichtung anzubieten', () => {
    const files = seedProfile('projekt', 42)
    expect(JSON.parse(files['settings.json']!)).toEqual({ setupAutoOffer: false })
    expect(JSON.parse(files['environments.json']!)).toEqual([{ path: resolve('projekt'), openedAt: 42 }])
  })

  it('ohne Ordner startet die App auf der Startseite', () => {
    expect(Object.keys(seedProfile(undefined, 0))).toEqual(['settings.json'])
  })
})

describe('devArgs', () => {
  it('gibt der App ein eigenes Profil, damit die Minimap des Nutzers offen bleiben darf', () => {
    expect(devArgs(9333, '/tmp/p')).toEqual(['dev', '--remoteDebuggingPort', '9333', '--', '--user-data-dir=/tmp/p'])
  })

  it('ohne Profil nimmt sie das echte', () => {
    expect(devArgs(9400, undefined)).toEqual(['dev', '--remoteDebuggingPort', '9400'])
  })
})

describe('Ablage und Kontaktbogen', () => {
  it('legt alles unter dem Temp-Ordner ab, nicht im Repo', () => {
    expect(liveRoot('/tmp')).toMatch(/^[\\/]tmp[\\/]minimap-live$/)
  })

  it('verteilt die Bilder auf höchstens vier Spalten', () => {
    expect(sheetGrid(14)).toEqual({ cols: 4, rows: 4 })
    expect(sheetGrid(2)).toEqual({ cols: 2, rows: 1 })
    expect(sheetGrid(0)).toEqual({ cols: 1, rows: 0 })
  })
})

describe('startOptions', () => {
  it('startet ohne Angaben auf 9333 mit Testprofil und ohne Ordner', () => {
    expect(startOptions({})).toEqual({ port: 9333, real: false, folder: undefined })
  })

  it('nimmt Port, echtes Profil und Ordner aus den Angaben', () => {
    expect(startOptions({ port: '9444', profile: 'real', folder: 'C:/p' })).toEqual({
      port: 9444,
      real: true,
      folder: 'C:/p'
    })
  })
})

describe('filmOptions', () => {
  it('filmt ohne Angaben 40 Bilder alle 150 ms, jedes fünfte auf den Bogen, das ganze Fenster', () => {
    expect(filmOptions({})).toEqual({ frames: 40, every: 150, step: 5, clip: undefined })
  })

  it('übernimmt Angaben und einen Ausschnitt; ein Schalter ohne Wert ist kein Ausschnitt', () => {
    expect(filmOptions({ frames: '6', every: '100', step: '1', clip: 'header.bar' })).toEqual({
      frames: 6,
      every: 100,
      step: 1,
      clip: 'header.bar'
    })
    expect(filmOptions({ clip: true }).clip).toBeUndefined()
  })
})

describe('Kontaktbogen', () => {
  it('liest die Breite aus dem Kopf eines PNG', () => {
    const header = new Uint8Array(24)
    new DataView(header.buffer).setUint32(16, 1040)
    expect(pngWidth(header)).toBe(1040)
  })

  it('legt schmale Bilder zu viert nebeneinander und breite untereinander', () => {
    expect(sheetColumns(500)).toBe(4)
    expect(sheetColumns(1040)).toBe(2)
    expect(sheetColumns(2200)).toBe(1)
    expect(sheetColumns(0)).toBe(4)
  })
})

describe('angehängte Sessions', () => {
  const rows = [
    { pid: 10, ppid: 1, command: 'node electron-vite.js dev' },
    { pid: 11, ppid: 10, command: 'electron.exe .' },
    { pid: 12, ppid: 11, command: 'electron.exe --type=utility' },
    { pid: 13, ppid: 12, command: 'C:\\Users\\x\\.local\\bin\\claude.exe attach 994df0c3' },
    { pid: 14, ppid: 12, command: '"C:\\bin\\claude.exe" attach 994df0c3' },
    { pid: 20, ppid: 1, command: 'claude attach fremd' }
  ]

  it('findet `claude attach` unter der Live-App, gleich wie tief, jede Session einmal', () => {
    expect(attachedSessions(rows, 10)).toEqual(['994df0c3'])
  })

  it('zählt fremde Anhänge nicht mit', () => {
    expect(attachedSessions(rows, 99)).toEqual([])
  })

  it('liest die Prozessliste von ps', () => {
    expect(parsePs('  10     1 node dev\n13 12 claude attach a1\n\n')).toEqual([
      { pid: 10, ppid: 1, command: 'node dev' },
      { pid: 13, ppid: 12, command: 'claude attach a1' }
    ])
  })

  it('liest die Prozessliste von PowerShell, auch einen einzelnen Prozess und Unlesbares', () => {
    expect(parseCimJson('{"ProcessId":5,"ParentProcessId":4,"CommandLine":null}')).toEqual([
      { pid: 5, ppid: 4, command: '' }
    ])
    expect(parseCimJson('[{"ProcessId":5,"ParentProcessId":4,"CommandLine":"claude attach b"}]')).toHaveLength(1)
    expect(parseCimJson('kaputt')).toEqual([])
    expect(parseCimJson('')).toEqual([])
  })
})
