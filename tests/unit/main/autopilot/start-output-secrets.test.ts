/**
 * Geheimnisse in der Ausgabe eines gescheiterten Starts (always-on-agents/29): Sie erreichen weder
 * `autopilot-runs.json` noch `autopilot.json` noch die Oberfläche; alte Einträge werden beim Lesen maskiert.
 */
import { describe, expect, it, vi } from 'vitest'
import { createAutopilotStore } from '@src/main/adapters/app-data/autopilot-store'
import { createRunsStore } from '@src/main/adapters/app-data/runs-store'
import { launchFailure, preparationFailure } from '@src/main/autopilot/start-failures'
import { startedRun } from '@src/shared/autopilot/runs'
import { gatheredOutput, type UnattendedStartOutcome } from '@src/shared/autopilot/unattended-start'
import { afterStart, needsTicketCopy, unknownState } from '@src/shared/autopilot/watch'
import { memoryAppData } from '@tests/fakes/app-data'
import { ENV, path, settled, ticket, world } from './watcher-world'

const TICKET = path('01')
const SECRETS = ['geheim-1', 'geheim-2', 'geheim-3', 'ghp_abcdefghijklmnopqrstuv']
const OUTPUT = [
  '> npm ci',
  'NPM_TOKEN=geheim-1',
  'Authorization: Bearer geheim-2',
  'https://luis:geheim-3@example.org/paket',
  'ghp_abcdefghijklmnopqrstuv',
  'npm ERR! kaputt'
].join('\n')
const MASKED = [
  '> npm ci',
  'NPM_TOKEN=***',
  'Authorization: Bearer ***',
  'https://***@example.org/paket',
  '***',
  'npm ERR! kaputt'
].join('\n')

function stores(initial = {}) {
  const { appData, files } = memoryAppData(initial)
  const log = { error: vi.fn() }
  return { files, runs: createRunsStore(appData, log, 'posix'), store: createAutopilotStore(appData, log, 'posix') }
}

const prepared = (output: string) =>
  preparationFailure('/wt/f-01', output, { ok: false, step: 'setup', command: 'npm ci', exitCode: 1 })

describe('Geheimnisse in der Fehlerausgabe', () => {
  it.each<[string, UnattendedStartOutcome]>([
    ['Vorbereitung', prepared(OUTPUT)],
    [
      'Start von Claude',
      launchFailure(
        '/wt/f-01',
        { kind: 'cli-failed', message: `Fehler\n${OUTPUT}` },
        { launched: false, verified: false }
      )
    ]
  ])('%s: beide Dateien enthalten nur die maskierte Ausgabe', (_step, result) => {
    const { files, runs, store } = stores()
    runs.update(ENV, (before) => startedRun(before, TICKET, result, { now: 1, manual: false }))
    store.saveMemory(ENV, afterStart(store.memory(ENV), TICKET, result, { now: 1, manual: false }))
    for (const file of ['autopilot-runs.json', 'autopilot.json'] as const) {
      const written = JSON.stringify(files.get(file))
      expect(written).toContain('npm ERR! kaputt')
      for (const secret of SECRETS) expect(written).not.toContain(secret)
    }
    expect(runs.runs(ENV)[0]?.output).toBe(MASKED)
    expect(store.memory(ENV).failures[0]?.output).toBe(MASKED)
  })

  it('alte Einträge im Klartext werden beim Lesen maskiert, auch für den Dialog', () => {
    const old = { ticket: TICKET, reason: 'prepare-failed', output: OUTPUT }
    const { runs, store } = stores({
      'autopilot-runs.json': { [ENV]: [{ ...old, start: 1, end: 1, result: 'prepare-failed' }] },
      'autopilot.json': { [ENV]: { memory: { streak: 1, failures: [{ ...old, at: 1 }] } } }
    })
    expect(runs.runs(ENV)[0]?.output).toBe(MASKED)
    const state = unknownState(store.config(ENV), store.memory(ENV), new Set())
    expect(state.stuck[0]?.failed?.output).toBe(MASKED)
  })

  it('ein Wurf beim Start: der Stand für die Oberfläche trägt die maskierte Meldung', async () => {
    const w = world()
    w.board.tickets = [ticket('01')]
    w.start.mockRejectedValueOnce(new Error('API_KEY=geheim-1 falsch'))
    w.configure({ on: true })
    w.open()
    await settled()
    expect(w.published.at(-1)!.stuck[0]?.failed?.output).toBe('API_KEY=*** falsch')
    const [, logged] = w.log.error.mock.lastCall as [string, Error]
    expect(logged.message).toBe('API_KEY=*** falsch')
    expect(logged.stack).toContain('API_KEY=*** falsch')
    expect(logged.stack).not.toContain('geheim-1')
  })

  it('maskiert vor dem Kürzen: Ein Schnitt mitten im Geheimnis lässt keinen Rest stehen', () => {
    const secret = 'g'.repeat(100)
    const result = prepared(`API_KEY=${secret}\n${'a'.repeat(63_950)}`)
    expect('output' in result && result.output).toBe(`API_KEY=***\n${'a'.repeat(63_950)}`)
  })

  it('ein Geheimnis über zwei Teilausgaben und an der Grenze des Puffers bleibt verborgen', () => {
    const split = ['API_KEY=geh', 'eim-1\n', 'kaputt'].reduce(gatheredOutput, '')
    expect(prepared(split)).toMatchObject({ output: 'API_KEY=***\nkaputt' })
    const long = Array.from({ length: 1_000 }, (_, at) => `API_KEY=geheim-${at}\n${'a'.repeat(990)}\n`)
    const gathered = long.reduce(gatheredOutput, '')
    expect(gathered.length).toBeLessThan(600_000)
    const result = prepared(gathered)
    const output = 'output' in result ? result.output : undefined
    expect(output).toHaveLength(64_000)
    expect(output).not.toContain('geheim')
  })

  it('Befehle ohne Zustimmung: maskiert gespeichert, Pfade bleiben, wie sie sind', () => {
    const { files, runs, store } = stores()
    const result = preparationFailure('/wt/f-01', '', {
      ok: false,
      step: 'setup',
      approval: ['API_KEY=geheim-1 npm ci', 'npm run build']
    })
    runs.update(ENV, (before) => startedRun(before, TICKET, result, { now: 1, manual: false }))
    store.saveMemory(ENV, afterStart(store.memory(ENV), TICKET, result, { now: 1, manual: false }))
    for (const file of ['autopilot-runs.json', 'autopilot.json'] as const)
      expect(JSON.stringify(files.get(file))).not.toContain('geheim-1')
    expect(store.memory(ENV).failures[0]?.affected).toEqual(['API_KEY=*** npm ci', 'npm run build'])
    expect(preparationFailure('/wt/f-01', '', { ok: false, step: 'copy', files: ['config/KEY=a.json'] })).toMatchObject(
      {
        affected: ['config/KEY=a.json']
      }
    )
  })

  it('Pfade bleiben beim Lesen, wie sie sind: Der Wächter erkennt daran die fehlende Kopie des Tickets', () => {
    const file = '.scratch/foo/issues/03-sk-abcdefghijklmnopqrst1.md'
    const old = { ticket: file, reason: 'ticket-copy-failed', worktree: '/wt/f-01', affected: [file] }
    const { runs, store } = stores({
      'autopilot-runs.json': { [ENV]: [{ ...old, start: 1, end: 1, result: 'prepare-failed' }] },
      'autopilot.json': { [ENV]: { memory: { streak: 1, failures: [{ ...old, at: 1 }] } } }
    })
    expect(runs.runs(ENV)[0]?.affected).toEqual([file])
    const [failed] = store.memory(ENV).failures
    expect(failed?.affected).toEqual([file])
    expect(needsTicketCopy(failed!)).toBe(true)
  })

  it('alte Befehle im Klartext werden beim Lesen maskiert und bleiben in der erlaubten Länge', () => {
    const affected = ['API_KEY=geheim-1 npm ci', `${'a'.repeat(4_086)} API_KEY=x`]
    const old = { ticket: TICKET, reason: 'prepare-failed', failure: 'setup-approval', affected }
    const { runs, store } = stores({
      'autopilot-runs.json': { [ENV]: [{ ...old, start: 1, end: 1, result: 'prepare-failed' }] },
      'autopilot.json': { [ENV]: { memory: { streak: 1, failures: [{ ...old, at: 1 }] } } }
    })
    for (const read of [runs.runs(ENV)[0]?.affected, store.memory(ENV).failures[0]?.affected]) {
      expect(read?.[0]).toBe('API_KEY=*** npm ci')
      expect(read?.[1]).toHaveLength(4_096)
    }
  })
})
