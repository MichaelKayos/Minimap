import { fakeShell, parts, run, useComposeFolder } from './compose-fakes'
import { autopilotLocks } from '@src/main/adapters/app-data/autopilot-locks'

import { EventEmitter } from 'node:events'
import { expect, it, vi } from 'vitest'
import { autopilotCommand, foreground } from '@src/main/app/autopilot-cli'
import { eventLine, reportRuns } from '@src/main/app/autopilot-report'

it('endet bei Strg+C mit 0 und gibt die Sperre frei', async () => {
  const signals = new EventEmitter()
  const dispose = vi.fn()
  const result = foreground(signals, () => ({ dispose }))
  signals.emit('SIGINT')
  expect(await result).toBe(0)
  expect(dispose).toHaveBeenCalledOnce()
  expect(signals.listenerCount('SIGTERM')).toBe(0)
})
it('meldet nur neue Ereignisse und hält die Versionsnummer in jeder JSON-Zeile', () => {
  const emit = vi.fn()
  const changed = reportRuns([], emit)
  changed({ starting: ['ticket'], runs: [] })
  changed({ starting: [], runs: [{ ticket: 'ticket', start: 1, result: 'start-failed' }] })
  changed({ starting: [], runs: [{ ticket: 'ticket', start: 1, result: 'start-failed' }] })
  expect(emit.mock.calls).toEqual([
    [{ ticket: 'ticket', event: 'picked' }],
    [{ ticket: 'ticket', event: 'result', result: 'start-failed' }]
  ])
  expect(JSON.parse(eventLine({ event: 'ready' }, true))).toEqual({ version: 1, event: 'ready' })
  expect(eventLine({ event: 'picked', ticket: 'a\nb' }, false)).toBe('abgeholt · a b')
})
it('nennt nach einem Grenzstopp die Art der Grenze, als Wort und in der JSON-Zeile', () => {
  const emit = vi.fn()
  const changed = reportRuns([], emit)
  changed({ starting: [], runs: [{ ticket: 't', start: 1, result: 'limit-stopped', limit: 'time' }] })
  const event = { event: 'result', ticket: 't', result: 'limit-stopped', limit: 'time' } as const
  expect(emit).toHaveBeenLastCalledWith(event)
  expect(eventLine(event, false)).toContain('an Grenze gestoppt · Zeit')
  expect(JSON.parse(eventLine(event, true))).toEqual({ version: 1, ...event })
})

it('meldet das Warten auf das Limit des Kontos einmal je Zeitpunkt, als Wort und mit Zeit (mehrere-konten/10)', () => {
  const emit = vi.fn()
  const changed = reportRuns([], emit)
  const until = new Date(2026, 11, 24, 14, 0).getTime()
  for (const limit of [{}, {}, { until }, { until }, undefined, {}]) changed({ starting: [], runs: [], limit })
  expect(emit.mock.calls).toEqual([[{ event: 'limited' }], [{ event: 'limited', until }], [{ event: 'limited' }]])
  expect(eventLine({ event: 'limited' }, false)).toBe('wartet · Limit erreicht')
  expect(eventLine({ event: 'limited', until }, false)).toBe('wartet · Limit bis 24.12.26, 14:00')
  expect(JSON.parse(eventLine({ event: 'limited', until }, true))).toEqual({ version: 1, event: 'limited', until })
})

useComposeFolder()

it('liest den leeren Stand im eigenen Profil und meldet Eingabefehler ohne Fenster', async () => {
  const { shell } = fakeShell()
  const app = { ...parts(), autopilotLocks }
  const lines: string[] = []
  const call = (...args: string[]) => autopilotCommand(app, shell, [...args, '--json'], (line) => lines.push(line))
  expect(await call('status', run.folder)).toBe(0)
  expect(await call(run.folder, '--concurrency', '0')).toBe(2)
  expect(await call(run.folder + '/fehlt')).toBe(1)
  expect(lines.map((line) => JSON.parse(line))).toMatchObject([
    { version: 1, locked: false, config: { on: false }, runs: [] },
    { version: 1, event: 'invalid' },
    { version: 1, event: 'unavailable' }
  ])
})

it('meldet einmal, was das Konto vom Nutzer braucht (mehrere-konten/04, 08)', () => {
  const emit = vi.fn()
  const changed = reportRuns([], emit)
  const view = { starting: [], runs: [] }
  changed({ ...view, account: 'signed-out' })
  changed({ ...view, account: 'signed-out' })
  changed({ ...view, account: 'account-missing' })
  changed(view)
  expect(emit.mock.calls).toEqual([[{ event: 'auth' }], [{ event: 'auth', account: 'account-missing' }]])
})
