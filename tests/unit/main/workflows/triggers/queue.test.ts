/** Ein- und Ausschalten laufen in derselben Warteschlange wie die Ereignisse (workflows/74). */
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { createQueue } from '@src/main/workflows/triggers/queue'
import { environment, harness, ok } from './trigger-harness'

vi.setConfig({ testTimeout: 20_000 })

let directory = ''
beforeEach(() => {
  directory = mkdtempSync(join(tmpdir(), 'queue-'))
})
afterEach(() => rmSync(directory, { recursive: true, force: true }))

const moved = { environment, ticket: '.scratch/a/issues/01-a.md', from: 'backlog', to: 'done' }

it('arbeitet nacheinander und geht nach einem Fehler weiter', async () => {
  const seen: string[] = []
  const serially = createQueue()
  const work = serially(async (name: string) => {
    seen.push(name + ' an')
    await Promise.resolve()
    if (name === 'a') throw new Error('a')
    seen.push(name + ' aus')
    return name
  })
  const first = work('a')
  const second = work('b')
  await expect(first).rejects.toThrow('a')
  expect(await second).toBe('b')
  expect(seen).toEqual(['a an', 'b an', 'b aus'])
})

it('speichert an einem eingeschalteten Autopiloten, während ein Ereignis ankommt, ohne eines von beiden zu verlieren', async () => {
  const context = harness(directory, { kind: 'event', event: 'ticket.moved' })
  ok(await context.activate())
  const event = context.happen('ticket.moved', moved)
  const woken = context.monitor.wake(event)
  const [saved] = await Promise.all([context.activate(context.monitor, 2), woken])
  ok(saved)
  await vi.waitFor(() => expect(context.list()).toHaveLength(1))
  expect(ok(context.monitor.triggers.status()).entries).toMatchObject([{ status: 'active', parallel: 2 }])
})

it('startet nach dem Ausschalten nichts mehr', async () => {
  const context = harness(directory, { kind: 'event', event: 'ticket.moved' })
  ok(await context.activate())
  const event = context.happen('ticket.moved', moved)
  const off = context.monitor.triggers.deactivate('file')
  await context.monitor.wake(event)
  ok(await off)
  expect(context.list()).toHaveLength(0)
  expect(ok(context.monitor.triggers.status()).entries).toEqual([])
})

it('setzt nicht aus, wenn während einer Fastlane mehr als hundert Ereignisse kommen (workflows/88)', async () => {
  const context = harness(directory, { kind: 'event', event: 'ticket.moved' })
  ok(await context.activate())
  Object.assign(context.source, { held: true, turn: 'later' })
  await context.deliver('ticket.moved', moved)
  for (let count = 0; count < 100; count++) context.happen('ticket.moved', moved)
  await context.monitor.open()
  const row = () => ok(context.monitor.triggers.status()).entries[0]
  expect(row()).toMatchObject({ status: 'active', queued: 101 })
  expect(context.list()).toHaveLength(0)
  // Der Halt endet; auch was danach noch wartet, setzt nichts aus.
  context.source.held = false
  await context.deliver('ticket.moved', moved)
  expect(row()).toMatchObject({ status: 'active', queued: 102 })
})
