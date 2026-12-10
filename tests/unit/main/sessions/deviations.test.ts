import { afterEach, expect, it, vi } from 'vitest'
import { claudeCli } from '@src/main/adapters/claude-cli'
import { watchActivity } from '@src/main/sessions/activity'

afterEach(() => vi.useRealTimers())

/** Eine Abfrage mit dieser Ausgabe von `claude agents --json`, so oft wie `polls`. */
async function pollWith(stdout: string, polls: number) {
  vi.useFakeTimers()
  const log = { error: vi.fn(), info: vi.fn() }
  const changed = vi.fn()
  const runClaude = vi.fn(async () => ({ exitCode: 0, stdout, stderr: '' }))
  const watch = watchActivity(
    { cli: claudeCli({ runClaude }), data: { readHostApp: async () => undefined }, log },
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
  const withInvented = JSON.stringify([{ ...known, kind: 'geheimer-wert-xyz' }])
  const plain = JSON.stringify([{ ...known, kind: 'background' }])
  const invented = await pollWith(withInvented, 4)
  const normal = await pollWith(plain, 4)

  expect(invented.log.info).toHaveBeenCalledTimes(1)
  expect(invented.log.info).toHaveBeenCalledWith('Abweichung von Claude Code', { kind: 'unknown-kind', count: 1 })
  expect(JSON.stringify(invented.log.info.mock.calls)).not.toContain('geheimer-wert-xyz')
  expect(normal.log.info).not.toHaveBeenCalled()
  // Die Anzeige bleibt, wie sie ohne Protokoll wäre: Status aus `busy`, nur der Ort fehlt bei der unbekannten Art.
  expect(invented.changed).toHaveBeenCalledTimes(1)
  expect(invented.watch.activityOf('s1')).toMatchObject({ status: 'running', location: undefined })
  expect(normal.watch.activityOf('s1')).toMatchObject({ status: 'running', location: 'background' })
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
