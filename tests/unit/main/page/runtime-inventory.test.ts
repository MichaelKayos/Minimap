import * as v from 'valibot'
import { expect, it, vi } from 'vitest'
import { absolutePath } from '@src/shared/brands'
import { coreEventEntry } from '@src/shared/contract/events'
import { createEventSink } from '@src/main/page/event-sink'
import { localEvents } from '@src/main/page/local-events'
import { createRuntimeInventory } from '@src/main/page/runtime-inventory'
import { sid } from '@tests/fakes/session-id'

const environment = absolutePath('/projekt')
function setup() {
  const local = localEvents(vi.fn())
  const events = createEventSink({ boot: 'a', now: () => 1, outlets: [local], log: vi.fn() })
  const inventory = createRuntimeInventory(local, ['claude', 'codex', 'local-test'], true)
  return { events, inventory, rows: () => inventory.read(environment).instances }
}

it('trennt Registrierung, fehlende Installation und zwei tatsächlich gestartete Anbieter', () => {
  const { events, inventory, rows } = setup()
  expect(rows()).toEqual([])
  inventory.checked({ state: 'ok', anyReady: true, providers: [{ id: 'claude', state: 'ready' }] })
  expect(inventory.read().providers).toEqual(
    expect.arrayContaining([
      { id: 'claude', availability: 'ready' },
      { id: 'gemini', availability: 'unavailable' },
      { id: 'local-test', availability: 'registered' }
    ])
  )
  const cli = { kind: 'cli', sessionId: sid('a') } as const
  const native = { kind: 'native', sessionId: sid('b') } as const
  const status = coreEventEntry('session.status-changed').payload
  events.publish('session.status-changed', { ...cli, status: 'running', environment })
  events.publish(
    'session.status-changed',
    v.parse(status, { ...native, provider: 'codex', status: 'running', environment })
  )
  const initial = rows()
  expect(initial.map((x) => x.owner)).toEqual(['claude', 'codex'])
  expect(inventory.read().instances).toEqual([])
  expect(inventory.read(absolutePath('/anderes')).instances).toEqual([])
  events.publish('session.status-changed', { ...cli, status: 'needs-you', environment })
  expect(rows()[0]).toMatchObject({ instance: initial[0]?.instance, state: 'waiting' })
  events.publish('session.ended', cli)
  events.publish('session.run-finished', { ...native, result: 'unknown', environment })
  expect(rows().map((x) => x.state)).toEqual(['ended', 'unknown'])
  events.publish('session.status-changed', { ...native, status: 'running', environment })
  expect(rows()[0]?.instance).not.toBe(initial[1]?.instance)
  events.publish('session.ended', native)
  expect(rows().map((x) => x.state)).toEqual(['ended', 'ended'])
  inventory.dispose()
  events.publish('session.status-changed', { ...cli, status: 'running', environment })
  expect(rows()).toEqual([])
})

it('zählt die laufenden Turns einer Instanz über alle Umgebungen (mehrere-konten/07)', () => {
  const { inventory } = setup()
  const ends = [environment, absolutePath('/anderes')].map((root, at) => inventory.turn(`lauf-${at}`, root, 'claude:x'))
  inventory.turn('lauf-3', environment, 'claude')
  inventory.host('claude:x')
  expect(inventory.turnsOf('claude:x')).toBe(2)
  ends[0]?.('ended')
  expect(inventory.turnsOf('claude:x')).toBe(1)
})

it('erkennt den Hostabbruch, verwirft verspätete Enden und übernimmt nach Neustart keine Aktivität', () => {
  const { inventory } = setup()
  const stop = inventory.host('host')
  const first = inventory.read().instances[0]
  stop('unknown')
  stop('ended')
  expect(inventory.read().instances[0]?.state).toBe('unknown')
  const next = inventory.host('host')
  stop('ended')
  const current = inventory.read().instances[0]
  expect(current?.instance).not.toBe(first?.instance)
  expect(current?.state).toBe('running')
  next('ended')
  expect(inventory.read().instances[0]?.state).toBe('ended')
  inventory.dispose()
  const restarted = setup().inventory
  expect(restarted.read().instances).toEqual([])
  restarted.dispose()
})

it('entfernt die alte Zuordnung beim Wechsel über einen unbekannten Ordner', () => {
  const { events, inventory, rows } = setup()
  const cli = { sessionId: sid('wechsel'), kind: 'cli' } as const
  events.publish('session.status-changed', { ...cli, status: 'running', environment })
  const id = rows()[0]?.instance
  events.publish('session.status-changed', { ...cli, status: 'needs-you' })
  expect(rows()).toEqual([])
  expect(inventory.read().instances[0]).toMatchObject({ instance: id, scope: 'unknown' })
  const other = absolutePath('/neu')
  events.publish('session.status-changed', { ...cli, status: 'running', environment: other })
  expect(inventory.read(other).instances[0]?.instance).toBe(id)
  expect(inventory.read().instances).toEqual([])
  inventory.dispose()
})

it('trennt gleichnamige Läufe beim Warten, Fortsetzen und Beenden nach Umgebung', () => {
  const { events, inventory, rows } = setup()
  const other = absolutePath('/anderes')
  const start = v.parse(coreEventEntry('workflow.run-started').payload, {
    environment,
    workflow: 'test',
    run: 'gleich',
    trigger: 'manual'
  })
  const { run } = start
  events.publish('workflow.run-started', start)
  events.publish('workflow.run-started', { ...start, environment: other })
  const second = () => inventory.read(other).instances[0]
  expect(second()).toMatchObject({ state: 'running' })
  expect(second()?.instance).not.toBe(rows()[0]?.instance)
  events.publish('workflow.run-waiting', { environment, run, for: 'human' })
  events.publish('workflow.run-resumed', { environment: other, run })
  events.publish('workflow.run-waiting', { run, for: 'human' })
  events.publish('workflow.run-resumed', { run })
  events.publish('workflow.run-ended', { run, outcome: 'completed' })
  expect(rows()[0]).toMatchObject({ state: 'waiting' })
  expect(second()).toMatchObject({ state: 'running' })
  events.publish('workflow.run-ended', { environment: other, run, outcome: 'completed' })
  expect(second()).toMatchObject({ state: 'ended' })
  expect(rows()[0]).toMatchObject({ state: 'waiting' })
  events.publish('workflow.run-resumed', { environment, run })
  expect(rows()[0]).toMatchObject({ state: 'running' })
  events.publish('workflow.run-ended', { environment, run, outcome: 'unknown' })
  expect(rows()[0]).toMatchObject({ state: 'unknown' })
  expect(second()).toMatchObject({ state: 'ended' })
  inventory.dispose()
})

it('bewahrt die Laufkennung über ein Warten und trennt die Wiederaufnahme nach dem Ende', () => {
  const { events, inventory, rows } = setup()
  const start = v.parse(coreEventEntry('workflow.run-started').payload, {
    environment,
    workflow: 'test',
    run: 'lauf',
    trigger: 'manual'
  })
  const { run } = start
  events.publish('workflow.run-ended', { environment, run, outcome: 'rejected' })
  events.publish('workflow.run-resumed', { environment, run })
  expect(rows()).toEqual([])
  expect(inventory.read().instances[0]).toMatchObject({ state: 'unknown', scope: 'unknown' })
  events.publish('workflow.run-ended', { environment, run, outcome: 'completed' })
  expect(inventory.read().instances[0]?.state).toBe('ended')
  events.publish('workflow.run-started', start)
  expect(inventory.read().instances).toEqual([])
  const first = rows()[0]?.instance
  events.publish('workflow.run-waiting', { environment, run, for: 'human' })
  expect(rows()[0]?.state).toBe('waiting')
  events.publish('workflow.run-resumed', { environment, run })
  expect(rows()[0]).toMatchObject({ state: 'running', instance: first })
  events.publish('workflow.run-ended', { environment, run, outcome: 'completed' })
  events.publish('workflow.run-resumed', { environment, run })
  expect(rows()[0]?.instance).not.toBe(first)
  expect(rows()[0]?.environment).toBe(environment)
  inventory.dispose()
})

it('begrenzt beendete Einträge ohne laufende Terminals zu verdrängen', () => {
  const { inventory, rows } = setup()
  const stop = inventory.terminal('dauer', environment)
  for (let i = 0; i < 300; i++) inventory.terminal(String(i), environment)('ended')
  expect(rows()).toHaveLength(257)
  expect(rows()[0]?.state).toBe('running')
  stop('ended')
  expect(rows()).toHaveLength(256)
  inventory.dispose()
})

it('liest nur die angeforderte Umgebung vom Wächter und beendet die Sicht beim Abbau', () => {
  const watchers = vi.fn(() => [{ id: 1, owner: 'explorer', started: 1 }])
  const inventory = createRuntimeInventory(localEvents(vi.fn()), [], false, watchers)
  expect(inventory.read(environment).watchers).toEqual([{ id: 1, owner: 'explorer', started: 1 }])
  expect(watchers).toHaveBeenCalledWith(environment)
  inventory.dispose()
  expect(inventory.read(environment).watchers).toEqual([])
  expect(watchers).toHaveBeenCalledTimes(1)
})

it('hält aktive Beobachter und höchstens 256 Abmeldungen ohne Meldungstexte oder fremde Pfade', () => {
  const { inventory } = setup()
  const current = inventory.trackActivity(environment, 'boardSnapshot')
  current.notify()
  const snapshot = inventory.read(environment).registrations
  current.notify()
  expect(snapshot[0]?.deliveries).toBe(1)
  expect(JSON.stringify(snapshot)).not.toContain(environment)
  for (let i = 0; i < 257; i++) {
    const timer = inventory.trackActivity(environment, 'projectRefresh')
    timer.dispose()
    timer.dispose()
    timer.notify()
  }
  const rows = inventory.read(environment).registrations
  expect(rows).toHaveLength(257)
  expect(rows[0]).toMatchObject({ source: 'boardSnapshot', deliveries: 2 })
  expect(rows.slice(1).every((row) => row.ended !== undefined && row.deliveries === 0)).toBe(true)
  expect(inventory.read(absolutePath('/anders')).registrations).toEqual([])
  expect(inventory.read().registrations).toEqual([])
  inventory.dispose()
  expect(inventory.read(environment).registrations).toEqual([])
})
