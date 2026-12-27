/** Nachlesen aus dem Journal, wenn lange nichts zum Auslöser passte (`replay.ts`, workflows/74). */
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createAppData } from '@src/main/adapters/app-data'
import { jsonWorkflows } from '@src/main/adapters/app-data/workflow-profile'
import { createActivations } from '@src/main/workflows/triggers/storage'
import { environment, harness, ok } from './trigger-harness'

// Jeder Fall schreibt Ablage und Laufjournal auf die Platte; unter Last dauert das mehrere Sekunden.
vi.setConfig({ testTimeout: 20_000 })

let directory = ''
beforeEach(() => {
  directory = mkdtempSync(join(tmpdir(), 'replay-'))
})
afterEach(() => rmSync(directory, { recursive: true, force: true }))

const moved = { environment: '/a', ticket: '.scratch/a/issues/01-a.md', from: 'backlog', to: 'done' }
const stored = () => jsonWorkflows(createAppData((name) => join(directory, name)))

describe('Ein Autopilot ohne Treffer über lange Zeit (workflows/74)', () => {
  const HOUR = 60 * 60_000
  const DAY = 24 * HOUR
  const event = { kind: 'event', event: 'ticket.moved', where: { to: 'done' } }
  const other = { ...moved, to: 'review' }
  const cursor = () => createActivations(stored(), environment).read()?.entries[0]?.cursor

  /** Eingeschaltet, danach fiel der Cursor aus dem Journal. */
  async function lost(trigger: Record<string, unknown> = event) {
    const context = harness(directory, trigger)
    context.happen('ticket.moved', moved)
    ok(await context.activate(undefined, 3))
    context.source.now += 8 * DAY
    context.happen('ticket.moved', other)
    expect(context.journal.events).toHaveLength(1)
    return context
  }

  it('rückt den Cursor höchstens einmal je Stunde auf das neueste Ereignis', async () => {
    const context = harness(directory, event)
    context.happen('ticket.moved', moved)
    ok(await context.activate())
    const first = await context.deliver('ticket.moved', other)
    await context.monitor.tick()
    expect(cursor()).toBe(first.id)
    const second = await context.deliver('ticket.moved', other)
    context.source.now += HOUR - 1
    await context.monitor.tick()
    expect(cursor()).toBe(first.id)
    context.source.now += 1
    await context.monitor.tick()
    expect(cursor()).toBe(second.id)
    expect(context.list()).toHaveLength(0)
  })

  it('findet nach zehn Tagen ohne Treffer, was kam, während kein Fenster offen war', async () => {
    const context = harness(directory, event)
    context.happen('ticket.moved', moved)
    ok(await context.activate())
    for (let day = 0; day < 10; day++) {
      context.source.now += DAY
      await context.deliver('ticket.moved', other)
      await context.monitor.tick()
    }
    context.happen('ticket.moved', moved)
    const reopened = context.fresh()
    await reopened.open()
    expect(context.list()).toHaveLength(1)
  })

  it('startet bei abgelaufenem Cursor alles, was das Journal noch hat, genau einmal', async () => {
    const context = await lost()
    const missed = [context.happen('ticket.moved', moved), context.happen('ticket.moved', moved)]
    const last = context.happen('ticket.moved', other)
    const reopened = context.fresh()
    await reopened.open()
    expect(
      context
        .list()
        .map(({ run }) => run.occurrence?.key)
        .sort()
    ).toEqual(missed.map(({ id }) => id))
    expect(cursor()).toBe(last.id)
    await reopened.open()
    expect(context.list()).toHaveLength(2)
  })

  it('startet nichts, was vor dem Einschalten oder vor einem nur am Ende fehlenden Cursor kam', async () => {
    const context = harness(directory, event)
    context.happen('ticket.moved', moved)
    context.source.now += 1000
    context.happen('ticket.moved', moved)
    ok(await context.activate())
    context.journal.events.pop()
    await context.fresh().open()
    expect(context.list()).toHaveLength(0)
  })

  it('liest bei einer Lücke neuer Tickets auch das Board neu', async () => {
    const context = await lost({ kind: 'event', event: 'ticket.created' })
    context.happen('ticket.created', { environment, ticket: moved.ticket })
    await context.fresh().open()
    expect(context.source.refreshTickets).toHaveBeenCalledOnce()
    expect(context.list()).toHaveLength(1)
  })

  it('verliert keinen Treffer, wenn die Ablage länger fehlt, als Minimap sich Anlässe merkt', async () => {
    const context = harness(directory, event)
    context.happen('ticket.moved', other)
    ok(await context.activate(undefined, 3))
    context.source.unreadable.add('triggers')
    const first = await context.deliver('ticket.moved', moved)
    for (let count = 0; count < 600; count++) await context.deliver('ticket.moved', other)
    const last = await context.deliver('ticket.moved', moved)
    context.source.unreadable.clear()
    await context.monitor.tick()
    expect(new Set(context.list().map(({ run }) => run.occurrence?.key))).toEqual(new Set([first.id, last.id]))
    await context.monitor.tick()
    expect(context.list()).toHaveLength(2)
  })
})
