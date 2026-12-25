import { mkdtempSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { describe, expect, it, onTestFinished, vi } from 'vitest'
import { createAppData } from '@src/main/adapters/app-data'
import { createRunsStore } from '@src/main/adapters/app-data/runs-store'
import { MAX_RUNS, type AutopilotRun } from '@src/shared/autopilot/runs'
import { failingAppData, memoryAppData } from '@tests/fakes/app-data'

const FILE = 'autopilot-run-counts.json'
const START = Date.UTC(2026, 11, 23, 10)
const run = (at: number, fields: Partial<AutopilotRun> = {}): AutopilotRun => ({
  ticket: `t${at}`,
  start: START + at,
  result: 'running',
  ...fields
})
const stuck = (at: number) => run(at, { result: 'stuck', end: START + at + 1 })
const reviewed = (at: number) => run(at, { result: 'in-review', end: START + at + 9 })
const open = (appData: ReturnType<typeof memoryAppData>['appData']) =>
  createRunsStore(appData, { error: vi.fn() }, 'posix')
const week = (runs: object) => ({ '2026-W52': { runs, long: {} } })

describe('Zählprotokoll der Läufe im Benutzerdatenordner', () => {
  it('schreibt je Ordner nur Summen, neben die anderer Ordner', () => {
    const { appData, files } = memoryAppData({ [FILE]: { 'c:/anderer': week({ stuck: 4 }) } })
    const store = createRunsStore(appData, { error: vi.fn() }, 'win32')
    store.update('C:\\Repo', () => [stuck(1)])
    expect(files.get(FILE)).toEqual({ 'c:/anderer': week({ stuck: 4 }), 'c:/repo': week({ stuck: 1 }) })
  })

  it('zählt über einen Neustart hinweg genau einmal, auch mit später Prüfung', () => {
    const { appData, files } = memoryAppData()
    open(appData).update('/repo', () => [run(1)])
    open(appData).update('/repo', () => [stuck(1)])
    open(appData).update('/repo', (runs) => [...runs, run(2)])
    expect(files.get(FILE)).toEqual({ '/repo': week({ stuck: 1 }) })
    open(appData).update('/repo', () => [reviewed(1), run(2)])
    expect(files.get(FILE)).toEqual({ '/repo': week({ 'in-review': 1 }) })
  })

  it('zählt den vorhandenen Verlauf beim ersten Schreiben einmal mit', () => {
    const { appData, files } = memoryAppData({ 'autopilot-runs.json': { '/repo': [stuck(1), stuck(2)] } })
    open(appData).update('/repo', () => [reviewed(1), stuck(2), stuck(3)])
    expect(files.get(FILE)).toEqual({ '/repo': week({ 'in-review': 1, stuck: 2 }) })
    open(appData).update('/repo', (runs) => [...runs, run(4)])
    expect(files.get(FILE)).toEqual({ '/repo': week({ 'in-review': 1, stuck: 2 }) })
  })

  it('behält die Summen, wenn Läufe aus dem Verlauf fallen oder er leer wird', () => {
    const { appData, files } = memoryAppData()
    for (let at = 0; at < MAX_RUNS + 3; at++) open(appData).update('/repo', (runs) => [...runs, stuck(at)])
    expect(open(appData).runs('/repo')).toHaveLength(MAX_RUNS)
    open(appData).update('/repo', () => [])
    expect(files.get(FILE)).toEqual({ '/repo': week({ stuck: MAX_RUNS + 3 }) })
  })

  it('zählt nicht, was der Verlauf nicht speichern konnte', () => {
    const { appData, files } = memoryAppData()
    const update = appData.update
    const full: typeof update = (file, change, options) => {
      if (file !== 'autopilot-runs.json') return update(file, change, options)
      change(undefined)
      return { ok: false, reason: 'io' }
    }
    open({ ...appData, update: full }).update('/repo', () => [stuck(1)])
    expect(files.get(FILE)).toEqual({ '/repo': {} })
  })

  it('speichert den Verlauf auch, wenn das Protokoll nicht schreibbar ist', () => {
    const { appData } = memoryAppData()
    const log = { error: vi.fn() }
    const update: typeof appData.update = (file, change, options) =>
      file === FILE ? failingAppData({ write: 'io' }).update(file, change) : appData.update(file, change, options)
    const store = createRunsStore({ ...appData, update }, log, 'posix')
    expect(store.update('/repo', () => [stuck(1)])).toBeUndefined()
    expect(store.runs('/repo')).toEqual([stuck(1)])
    expect(log.error).toHaveBeenCalledWith('autopilot.run-counts.write', 'io')
  })

  it('schreibt auf der Platte unter der Sperre des Verlaufs, aus zwei Wächtern nacheinander', () => {
    const folder = mkdtempSync(join(tmpdir(), 'minimap-run-counts-'))
    onTestFinished(() => rmSync(folder, { recursive: true, force: true }))
    const log = { error: vi.fn() }
    const process = () =>
      createRunsStore(
        createAppData((file) => join(folder, file)),
        log,
        'posix'
      )
    const [app, headless] = [process(), process()]
    app.update('/repo', () => [run(1)])
    app.update('/repo', () => [stuck(1)])
    headless.update('/repo', () => [stuck(1), stuck(2)])
    expect(log.error).not.toHaveBeenCalled()
    expect(JSON.parse(readFileSync(join(folder, FILE), 'utf8'))).toEqual({ version: 1, '/repo': week({ stuck: 2 }) })
  })
})
