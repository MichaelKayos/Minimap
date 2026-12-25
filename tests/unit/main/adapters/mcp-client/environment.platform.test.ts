/**
 * Umgebung und Befehl eines stdio-Servers (ollama-integration/11): Unter macOS kennt eine aus dem Finder gestartete App
 * nur den PATH des Systems; darum zählt der PATH der Login-Shell, die Variablen des Eintrags zuletzt.
 */
import { chmodSync, mkdirSync, mkdtempSync, realpathSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { delimiter, join } from 'node:path'
import { beforeAll, describe, expect, it } from 'vitest'
import { commandOnPath, stdioEnvironment } from '@src/main/adapters/mcp-client/environment'

describe('Umgebung eines stdio-Servers', () => {
  it('nimmt den PATH der Login-Shell', () => {
    expect(stdioEnvironment('/opt/homebrew/bin:/usr/bin', undefined)).toEqual({ PATH: '/opt/homebrew/bin:/usr/bin' })
  })

  it('lässt ohne gelesenen oder mit leerem PATH die Vorgabe des SDK stehen', () => {
    expect(stdioEnvironment(undefined, undefined)).toBeUndefined()
    expect(stdioEnvironment('', { FAKE: 'ja' })).toEqual({ FAKE: 'ja' })
  })

  it('die Variablen des Eintrags gewinnen, auch PATH', () => {
    expect(stdioEnvironment('/login/bin', { PATH: '/eigen/bin', FAKE: 'ja' })).toEqual({
      PATH: '/eigen/bin',
      FAKE: 'ja'
    })
    expect(stdioEnvironment('/login/bin', { FAKE: 'ja' })).toEqual({ PATH: '/login/bin', FAKE: 'ja' })
  })
})

describe('Befehl eines stdio-Servers im PATH, auf jedem System', () => {
  it('überspringt relative Ordner, fehlende Ordner und Ordner gleichen Namens', async () => {
    const root = realpathSync(mkdtempSync(join(tmpdir(), 'mcp-path-alle-')))
    const folder = join(root, 'ordner')
    const tools = join(root, 'werkzeuge')
    mkdirSync(join(folder, 'helfer'), { recursive: true })
    mkdirSync(tools)
    writeFileSync(join(tools, 'helfer'), '#!/bin/sh\n')
    chmodSync(join(tools, 'helfer'), 0o755)
    const path = ['relativ', join(root, 'fehlt'), folder, tools].join(delimiter)
    expect(await commandOnPath('helfer', path)).toBe(join(tools, 'helfer'))
    expect(await commandOnPath('unbekannt', path)).toBe('unbekannt')
    expect(await commandOnPath('a\\helfer', path)).toBe('a\\helfer')
    expect(await commandOnPath('helfer', '')).toBe('helfer')
  })
})

describe.skipIf(process.platform === 'win32')('Befehl eines stdio-Servers im PATH', () => {
  // Angelegt erst in beforeAll: Den Rumpf eines übersprungenen describe sammelt Vitest auch unter Windows.
  const root = realpathSync(mkdtempSync(join(tmpdir(), 'mcp-path-')))
  const first = join(root, 'erst')
  const second = join(root, 'dann')
  beforeAll(() => {
    mkdirSync(first)
    mkdirSync(second)
    writeFileSync(join(first, 'werkzeug'), 'kein Programm')
    mkdirSync(join(first, 'ordner'))
    for (const name of ['werkzeug', 'ordner']) {
      writeFileSync(join(second, name), '#!/bin/sh\n')
      chmodSync(join(second, name), 0o755)
    }
  })
  const path = ['relativ', first, second].join(delimiter)

  it('findet einen bloßen Namen im ersten Ordner, wo er ausführbar ist', async () => {
    expect(await commandOnPath('werkzeug', path)).toBe(join(second, 'werkzeug'))
    expect(await commandOnPath('ordner', path)).toBe(join(second, 'ordner'))
  })

  it('lässt Pfade, Unbekanntes und einen fehlenden PATH, wie sie sind', async () => {
    expect(await commandOnPath('./werkzeug', path)).toBe('./werkzeug')
    expect(await commandOnPath('/usr/bin/env', path)).toBe('/usr/bin/env')
    expect(await commandOnPath('gibt-es-nicht', path)).toBe('gibt-es-nicht')
    expect(await commandOnPath('werkzeug', undefined)).toBe('werkzeug')
  })
})
