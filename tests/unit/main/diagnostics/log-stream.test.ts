import { EventEmitter } from 'node:events'
import { mkdtempSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it, vi, type MockInstance } from 'vitest'
import { folderLog, logUncaught, processLog } from '@src/main/diagnostics'
import { createRequestContext } from '@src/main/diagnostics/request-context'
import { readEnv } from '@src/shared/env-catalog'

/** Eine Zeile des Protokolls, wie JSON sie liefert. */
interface Entry {
  level: string
  operation: string
  requestId?: string
  [field: string]: unknown
}

let folder: string
let stdout: MockInstance<typeof console.log>

beforeEach(() => {
  folder = mkdtempSync(join(tmpdir(), 'minimap-log-stream-'))
  stdout = vi.spyOn(console, 'log').mockImplementation(() => {})
  vi.spyOn(console, 'error').mockImplementation(() => {})
})

afterEach(() => {
  vi.restoreAllMocks()
  rmSync(folder, { recursive: true, force: true })
})

const fileLines = (): Entry[] =>
  readFileSync(join(folder, 'main.log'), 'utf8')
    .trim()
    .split('\n')
    .map((line) => JSON.parse(line) as Entry)

const streamLines = (): Entry[] => stdout.mock.calls.map((call) => JSON.parse(String(call[0])) as Entry)

describe('Protokoll als Strom (architecture/120)', () => {
  it('schreibt jede Zeile als JSON in die Datei und dieselbe Zeile auf stdout', () => {
    const log = folderLog(folder)

    log.error('Sessions neu lesen', new Error('kaputt'))
    log.warn('env.unknown', { names: ['MINIMAP_X'] })
    log.info('window.open', { window: 3 })

    expect(fileLines().map((entry) => [entry.level, entry.operation])).toEqual([
      ['error', 'Sessions neu lesen'],
      ['warn', 'env.unknown'],
      ['info', 'window.open']
    ])
    expect(streamLines()).toEqual(fileLines())
    // Eine Zeile je Aufruf, ohne weitere Argumente.
    expect(stdout.mock.calls.every((call) => call.length === 1)).toBe(true)
  })

  it('schreibt `debug` nur mit der Stufe `debug`', () => {
    folderLog(folder).debug('terminal.resize', { cols: 80 })
    expect(stdout).not.toHaveBeenCalled()

    folderLog(folder, { level: 'debug' }).debug('terminal.resize', { cols: 80 })
    expect(fileLines()).toEqual([expect.objectContaining({ level: 'debug', operation: 'terminal.resize', cols: 80 })])
  })

  it('lässt unterhalb der Stufe alles weg, in Datei und Strom', () => {
    const log = folderLog(folder, { level: 'warn' })

    log.info('window.open', { window: 1 })
    log.warn('env.unknown', { names: [] })
    log.uiError({ operation: 'Klick', type: 'Error', frames: [] })

    expect(fileLines().map((entry) => entry.level)).toEqual(['warn', 'error'])
    expect(streamLines()).toHaveLength(2)
  })

  it('trägt die Kennung des Vorgangs, solange einer läuft, auch nach `await`', async () => {
    const requests = createRequestContext()
    const log = folderLog(folder, { requestId: requests.current })

    log.info('vorher', {})
    await requests.run('a1b2', async () => {
      log.info('im Vorgang', {})
      await new Promise((resolve) => setTimeout(resolve, 1))
      log.error('nach dem Warten', new Error('x'))
    })
    log.info('nachher', {})

    expect(fileLines().map((entry) => [entry.operation, entry.requestId])).toEqual([
      ['vorher', undefined],
      ['im Vorgang', 'a1b2'],
      ['nach dem Warten', 'a1b2'],
      ['nachher', undefined]
    ])
  })

  it('wirft nicht, wenn stdout scheitert (gepackte App ohne Konsole), und schreibt die Datei trotzdem', () => {
    stdout.mockImplementation(() => {
      throw Object.assign(new Error('write EPIPE'), { code: 'EPIPE' })
    })
    const log = folderLog(folder)

    expect(() => log.info('app.start', {})).not.toThrow()
    expect(() => log.error('x', new Error('y'))).not.toThrow()
    expect(fileLines().map((entry) => entry.operation)).toEqual(['app.start', 'x'])
  })

  it('fängt Fehler des Stroms (EPIPE, EBADF), damit sie den Prozess nicht beenden, und gibt sie beim Abbau frei', () => {
    const target = Object.assign(new EventEmitter(), { stdout: new EventEmitter() })

    const guard = logUncaught(target as unknown as NodeJS.Process, folderLog(undefined))

    // Ohne Zuhörer würfe `emit('error')` und beendete den Prozess.
    expect(() => target.stdout.emit('error', Object.assign(new Error('write EPIPE'), { code: 'EPIPE' }))).not.toThrow()
    guard.dispose()
    expect(target.stdout.listenerCount('error')).toBe(0)
  })

  it('das Protokoll des Prozesses beginnt mit `app.start`, nimmt die Stufe aus `MINIMAP_LOG_LEVEL` und warnt vor unbekannten Variablen', () => {
    const { log } = processLog(folder, readEnv({ MINIMAP_LOG_LEVEL: 'warn', MINIMAP_TIPPFEHLER: '1' }), {
      version: '1.2.3'
    })
    log.info('window.open', { window: 1 })
    processLog(folder, undefined, { version: '1.2.4' })

    // Mit `warn` fällt `app.start` weg, die Warnung bleibt; ohne Katalog gilt `info`.
    expect(fileLines()).toEqual([
      expect.objectContaining({ level: 'warn', operation: 'env.unknown', names: ['MINIMAP_TIPPFEHLER'] }),
      expect.objectContaining({ level: 'info', operation: 'app.start', version: '1.2.4' })
    ])
  })
})
