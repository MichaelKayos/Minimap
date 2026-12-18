import { EventEmitter } from 'node:events'
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { rateLimit } from '@src/main/diagnostics/rate-limit'
import { errorLine, folderLog, logUncaught, uiErrorReporter } from '@src/main/diagnostics/logger'

let folder: string

beforeEach(() => {
  folder = mkdtempSync(join(tmpdir(), 'minimap-log-'))
  vi.spyOn(console, 'error').mockImplementation(() => {})
  vi.spyOn(console, 'log').mockImplementation(() => {})
})

afterEach(() => {
  vi.restoreAllMocks()
  rmSync(folder, { recursive: true, force: true })
})

const lines = (name = 'main.log') =>
  readFileSync(join(folder, name), 'utf8')
    .trim()
    .split('\n')
    .map((line) => JSON.parse(line))

describe('errorLine', () => {
  it('nennt Zeit, Vorgang, Art, Meldung und die ersten Aufrufstellen', () => {
    const error = new TypeError('kaputt')

    const entry = JSON.parse(errorLine('Sessions neu lesen', error, new Date(0)))

    expect(entry).toMatchObject({
      at: '1970-01-01T00:00:00.000Z',
      operation: 'Sessions neu lesen',
      type: 'TypeError',
      message: 'kaputt'
    })
    expect(entry.frames.length).toBeGreaterThan(0)
    expect(entry.frames.length).toBeLessThanOrEqual(8)
  })

  it('nimmt auch Werte, die kein Error sind', () => {
    expect(JSON.parse(errorLine('x', 'nur Text', new Date(0)))).toMatchObject({ type: 'Error', message: 'nur Text' })
  })

  it('lässt die Meldung von JSON-Fehlern weg, weil sie Teile der gelesenen Datei enthält', () => {
    let error: unknown
    try {
      JSON.parse('{"text": "geheimer Inhalt aus dem Transkript"')
    } catch (caught) {
      error = caught
    }

    const line = errorLine('Transkript lesen', error, new Date(0))

    expect(line).not.toContain('geheim')
    expect(JSON.parse(line).type).toBe('SyntaxError')
    expect(JSON.parse(line)).not.toHaveProperty('message')
  })

  it('kürzt lange Meldungen', () => {
    const entry = JSON.parse(errorLine('x', new Error('a'.repeat(5000)), new Date(0)))

    expect(entry.message).toHaveLength(1000)
  })
})

describe('folderLog: Fehler', () => {
  it('schreibt ohne Ordner nur auf stdout, als Zeile JSON (architecture/120)', () => {
    const stdout = vi.spyOn(console, 'log').mockImplementation(() => {})

    folderLog(undefined).error('App beenden', new Error('kaputt'))

    expect(stdout).toHaveBeenCalledOnce()
    expect(JSON.parse(String(stdout.mock.calls[0]?.[0]))).toMatchObject({
      level: 'error',
      operation: 'App beenden',
      message: 'kaputt'
    })
  })

  it('hängt jede Meldung als eigene Zeile an die Datei im Protokollordner', () => {
    const stdout = vi.spyOn(console, 'log').mockImplementation(() => {})
    const log = folderLog(folder)

    log.error('eins', new Error('a'))
    log.error('zwei', new Error('b'))

    expect(lines().map((entry) => entry.operation)).toEqual(['eins', 'zwei'])
    expect(stdout).toHaveBeenCalledTimes(2)
  })

  it('legt den Protokollordner an', () => {
    const nested = join(folder, 'logs')
    folderLog(nested).error('eins', new Error('a'))

    expect(readFileSync(join(nested, 'main.log'), 'utf8')).toContain('"eins"')
  })

  it('beginnt ab 1 MiB eine neue Datei und behält die vorige', () => {
    writeFileSync(join(folder, 'main.log'), 'x'.repeat(1024 * 1024) + '\n')

    folderLog(folder).error('neu', new Error('a'))

    expect(lines().map((entry) => entry.operation)).toEqual(['neu'])
    expect(readFileSync(join(folder, 'main.previous.log'), 'utf8')).toHaveLength(1024 * 1024 + 1)
  })

  it('wirft nicht, wenn sich die Datei nicht schreiben lässt', () => {
    // Ein Ordner, wo die Datei stehen müsste.
    const log = folderLog(join(folder, 'main.log', 'darunter'))
    writeFileSync(join(folder, 'main.log'), '')

    expect(() => log.error('eins', new Error('a'))).not.toThrow()
  })
})

/** Ein Prozess zum Nachbauen: Ereignisse am Prozess und an stdout. */
const fakeProcess = () => Object.assign(new EventEmitter(), { stdout: new EventEmitter() })

describe('logUncaught', () => {
  it('protokolliert unbehandelte Ablehnungen und Ausnahmen, ohne Ausnahmen selbst zu fangen', () => {
    const target = fakeProcess()
    logUncaught(target as unknown as NodeJS.Process, folderLog(folder))
    target.emit('unhandledRejection', new Error('abgelehnt'))
    target.emit('uncaughtExceptionMonitor', new Error('geworfen'))

    expect(lines().map((entry) => [entry.operation, entry.message])).toEqual([
      ['Unbehandelte Ablehnung', 'abgelehnt'],
      ['Nicht abgefangene Ausnahme', 'geworfen']
    ])
    // Ein eigener Handler für uncaughtException nähme Electron den Fehlerdialog.
    expect(target.listenerCount('uncaughtException')).toBe(0)
  })

  it('meldet beide Zuhörer beim Abbau wieder ab (architecture/64)', () => {
    const target = fakeProcess()

    logUncaught(target as unknown as NodeJS.Process, folderLog(folder)).dispose()

    expect(target.listenerCount('unhandledRejection') + target.listenerCount('uncaughtExceptionMonitor')).toBe(0)
    expect(target.stdout.listenerCount('error')).toBe(0)
  })
})

describe('Zeilen zum Stand', () => {
  it('schreibt Version und ConPTY des Helfers als eine Zeile', () => {
    vi.spyOn(console, 'log').mockImplementation(() => {})
    folderLog(folder).info('ConPTY-Helfer gestartet', { nodePty: '1.2.0-beta.19', conpty: 'mitgeliefert' })
    expect(lines()).toEqual([
      expect.objectContaining({
        level: 'info',
        operation: 'ConPTY-Helfer gestartet',
        nodePty: '1.2.0-beta.19',
        conpty: 'mitgeliefert'
      })
    ])
  })
})

describe('Fehler der Oberfläche (Nachlauf 01)', () => {
  it('schreibt je Fenster höchstens 20 je Minute und danach eine Zeile, wie viele verworfen wurden', () => {
    vi.spyOn(console, 'log').mockImplementation(() => {})
    const reportUiError = uiErrorReporter(folderLog(folder))
    const window = rateLimit(20, 60_000)
    const report = { operation: 'Schleife', type: 'Error', message: 'immer wieder', frames: [] }
    for (let index = 0; index < 25; index++) reportUiError(window, report, 0)
    // Ein anderes Fenster hat seine eigene Grenze.
    reportUiError(rateLimit(20, 60_000), report, 0)
    expect(lines()).toHaveLength(21)
    reportUiError(window, report, 60_000)
    const last = lines().slice(-2)
    expect(last[0]).toMatchObject({ level: 'info', operation: 'Fehler der Oberfläche verworfen', count: 5 })
    expect(last[1]).toMatchObject({ operation: 'renderer: Schleife' })
  })
})
