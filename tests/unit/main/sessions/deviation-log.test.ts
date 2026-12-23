import { afterEach, expect, it, vi } from 'vitest'
import { claudeCli } from '@src/main/adapters/claude-cli'
import { watchActivity } from '@src/main/sessions/activity'
import { sid } from '@tests/fakes/session-id'
import { cliCallsOn } from '@tests/fakes/cli-calls'

afterEach(() => vi.useRealTimers())

/** Eine Abfrage mit dieser Ausgabe von `claude agents --json`, so oft wie `polls`. */
async function pollWith(stdout: string, polls: number) {
  vi.useFakeTimers()
  const log = { error: vi.fn(), info: vi.fn() }
  const changed = vi.fn()
  const runClaude = vi.fn(async () => ({ exitCode: 0, stdout, stderr: '' }))
  const watch = watchActivity(
    { cli: claudeCli(cliCallsOn({ runClaude })), data: { readHostApp: async () => undefined }, log },
    () => true,
    changed,
    () => false,
    () => false
  )
  for (let i = 0; i < polls; i++) await vi.advanceTimersByTimeAsync(2_000)
  return { log, changed, watch }
}

const known = { sessionId: 's1', kind: 'background', status: 'busy', state: 'working' }

it('protokolliert eine erfundene unbekannte Art genau einmal, ohne Inhalt, und ändert die Anzeige nicht', async () => {
  const invented = { sessionId: 's2', kind: 'geheimer-wert-xyz', status: 'busy', state: 'working' }
  const withInvented = await pollWith(JSON.stringify([known, invented]), 4)
  const without = await pollWith(JSON.stringify([known]), 4)

  expect(withInvented.log.info).toHaveBeenCalledTimes(1)
  expect(withInvented.log.info).toHaveBeenCalledWith('Abweichung von Claude Code', { kind: 'unknown-kind', count: 1 })
  expect(JSON.stringify(withInvented.log.info.mock.calls)).not.toContain('geheimer-wert-xyz')
  expect(without.log.info).not.toHaveBeenCalled()
  // Dieselbe Eingabe mit und ohne die unbekannte Zeile: Die bekannte Session sieht gleich aus.
  expect(withInvented.watch.activityOf(sid('s1'))).toEqual(without.watch.activityOf(sid('s1')))
  expect(withInvented.watch.activityOf(sid('s1'))).toMatchObject({ status: 'running', location: 'background' })
  // Die unbekannte Art behält den Status aus `busy`; nur der Ort fehlt.
  expect(withInvented.watch.activityOf(sid('s2'))).toMatchObject({ status: 'running', location: undefined })
})

it('zählt unbekannte Status, Zustände und unlesbare Zeilen je Art einmal', async () => {
  const output = JSON.stringify([
    { sessionId: 's1', status: 'neu', state: 'neu' },
    { sessionId: 's2', status: 'neu2' },
    'keine Zeile',
    { ohne: 'sessionId' }
  ])
  const { log } = await pollWith(output, 3)
  const kinds = log.info.mock.calls.map(([, details]) => (details as { kind: string }).kind).sort()
  expect(kinds).toEqual(['unknown-state', 'unknown-status', 'unreadable-line'])
})

const totals = (log: { info: { mock: { calls: unknown[][] } } }) =>
  log.info.mock.calls.filter(([message]) => message === 'Abweichungen von Claude Code insgesamt')

it('schreibt beim Ende je Art die Summe ohne Inhalt', async () => {
  const output = JSON.stringify([
    { sessionId: 's1', kind: 'geheimer-wert-xyz', status: 'busy', state: 'working' },
    { sessionId: 's2', kind: 'noch-ein-wert', status: 'busy', state: 'working' },
    { sessionId: 's3', status: 'geheim-status' }
  ])
  const { log, watch } = await pollWith(output, 3)
  expect(totals(log)).toEqual([])
  watch.dispose()
  watch.dispose()
  expect(totals(log).map(([, details]) => details)).toEqual([
    { kind: 'unknown-kind', count: 8 },
    { kind: 'unknown-status', count: 4 }
  ])
  expect(JSON.stringify(log.info.mock.calls)).not.toMatch(/geheim|noch-ein/)
})

it('schreibt beim Ende nichts, wenn es keine Abweichung gab', async () => {
  const { log, watch } = await pollWith(JSON.stringify([known]), 3)
  watch.dispose()
  expect(log.info).not.toHaveBeenCalled()
})
