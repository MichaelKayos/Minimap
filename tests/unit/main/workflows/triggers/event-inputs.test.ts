import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import type { WorkflowField } from '@src/shared/workflows/settings'
import { eventIdOf } from '@src/shared/brands'
import { environment, harness, ok } from './trigger-harness'

// Jeder Fall schreibt Ablage und Laufjournal auf die Platte; unter Last dauert das mehrere Sekunden.
vi.setConfig({ testTimeout: 20_000 })

let directory = ''
beforeEach(() => {
  directory = mkdtempSync(join(tmpdir(), 'event-inputs-'))
})
afterEach(() => rmSync(directory, { recursive: true, force: true }))

const moved = { environment, ticket: '.scratch/a/issues/01-a.md', from: 'backlog', to: 'done' }
const number: WorkflowField = { name: 'pr', type: 'string', required: true }
const supplying = { kind: 'event', event: 'ticket.moved', inputs: { pr: 'ticket', branch: 'to' } }

function setup(trigger: Record<string, unknown>, startFields: WorkflowField[]) {
  const context = harness(directory, trigger)
  context.document.definition.settings = { startFields }
  const values = () => context.list().map((item) => item.run.checkpoints[0]?.state.initial)
  const row = () => ok(context.monitor.triggers.status()).entries[0]
  return { ...context, values, row }
}

describe('Eingaben aus dem Ereignis (workflows/72)', () => {
  it('aktiviert mit einer Pflichteingabe, die der Auslöser liefert, und startet mit ihren Werten', async () => {
    const context = setup(supplying, [number, { name: 'branch', type: 'string' }])
    ok(await context.activate())
    await context.deliver('ticket.moved', moved)
    await vi.waitFor(() => expect(context.values()).toEqual([{ 'start.pr': moved.ticket, 'start.branch': 'done' }]))
  })

  it('weist jede andere Pflichteingabe ohne Vorgabe weiter mit inputs ab', async () => {
    const context = setup(supplying, [
      number,
      { name: 'branch', type: 'string' },
      { name: 'goal', type: 'string', required: true }
    ])
    expect(await context.activate()).toEqual({ reason: 'inputs' })
  })

  it('weist von Hand mitgegebene Werte weiter ab', async () => {
    const context = setup(supplying, [number, { name: 'branch', type: 'string' }])
    const plan = await context.plan()
    const keys = plan.permissions.map((row) => row.key)
    expect(await context.monitor.triggers.activate({ plan, keys, values: { 'start.pr': '1' } })).toEqual({
      reason: 'inputs'
    })
  })

  it('liefert für ein nachgeholtes Ereignis dieselben Eingaben wie für ein sofort empfangenes', async () => {
    const context = setup(supplying, [number, { name: 'branch', type: 'string' }])
    context.happen('ticket.changed', { environment, ticket: moved.ticket })
    ok(await context.activate(undefined, 2))
    await context.deliver('ticket.moved', moved)
    await vi.waitFor(() => expect(context.values()).toHaveLength(1))
    context.happen('ticket.moved', moved)
    await context.fresh().open()
    await vi.waitFor(() => expect(context.values()).toHaveLength(2))
    const expected = { 'start.pr': moved.ticket, 'start.branch': 'done' }
    expect(context.values()).toEqual([expected, expected])
  })

  it.each([
    ['fehlt', { other: 'x' }],
    ['passt nicht', { path: '../outside' }],
    ['ist kein einfacher Wert', { path: ['a'] }]
  ])('startet nichts und setzt mit event-inputs aus, wenn der Wert %s', async (_, payload) => {
    const trigger = { kind: 'event', event: 'ext.demo.done', inputs: { file: 'path' } }
    const context = setup(trigger, [{ name: 'file', type: 'file', required: true }])
    ok(await context.activate())
    const origin = { version: 1 as const, environment }
    await context.monitor.wake({ name: 'ext.demo.done', id: eventIdOf('a', 1), at: 1, payload, origin })
    expect(context.list()).toHaveLength(0)
    expect(context.row()).toMatchObject({ status: 'paused', reason: 'event-inputs' })
  })

  it('nimmt die Vorgabe, wenn ein Feld im Ereignis fehlt', async () => {
    const trigger = { kind: 'event', event: 'ticket.review-changed', inputs: { ticket: 'ticket' } }
    const context = setup(trigger, [{ name: 'ticket', type: 'string', required: true, default: 'alle' }])
    ok(await context.activate())
    await context.deliver('ticket.review-changed', { environment })
    await vi.waitFor(() => expect(context.values()).toEqual([{ 'start.ticket': 'alle' }]))
  })
})
