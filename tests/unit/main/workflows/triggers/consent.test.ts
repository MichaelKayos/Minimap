/** Eine neue Fassung oder mehr Rechte schalten aus, bis ein Mensch zustimmt (workflows/76, Entscheidung 12). */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import type { WorkflowNode } from '@src/shared/workflows/model'
import { environment, harness, ok, shape } from './trigger-harness'

// Jeder Fall schreibt Ablage und Laufjournal auf die Platte; unter Last dauert das mehrere Sekunden.
vi.setConfig({ testTimeout: 20_000 })

let directory = ''
beforeEach(() => {
  directory = mkdtempSync(join(tmpdir(), 'consent-'))
})
afterEach(() => rmSync(directory, { recursive: true, force: true }))

const moved = { environment, ticket: '.scratch/a/issues/01-a.md', from: 'backlog', to: 'done' }

async function setup() {
  const context = harness(directory, { kind: 'event', event: 'ticket.moved' })
  ok(await context.activate())
  const row = () => ok(context.monitor.triggers.status()).entries[0]
  return { ...context, row }
}

describe('Zustimmung zu Fassung und Rechten', () => {
  it('setzt mit einer neueren Fassung aus, startet nichts und bleibt aus, bis jemand die neue einschaltet', async () => {
    const context = await setup()
    context.document.newer.push('2')
    await context.deliver('ticket.moved', moved)
    expect(context.row()).toMatchObject({ version: '1', status: 'paused', reason: 'version' })
    await context.deliver('ticket.moved', moved)
    expect(context.list()).toHaveLength(0)
    expect(await context.activate()).toEqual({ reason: 'changed' })

    context.document.definition.version = '2'
    const { plan } = ok(await context.monitor.preview({ id: 'def', version: '2' }))
    const keys = plan.permissions.map((row) => row.key)
    ok(await context.monitor.triggers.activate({ plan, values: {}, keys }))
    expect(context.row()).toMatchObject({ version: '2', status: 'active' })
    expect(context.row()).not.toHaveProperty('reason')
    await context.deliver('ticket.moved', moved)
    await vi.waitFor(() => expect(context.list()).toHaveLength(1))
  })

  it('setzt mit rights aus, wenn der Lauf andere Rechte braucht als die gezeigten, und startet nichts', async () => {
    const context = await setup()
    context.source.fingerprint = 'wider'
    await context.deliver('ticket.moved', moved)
    expect(context.row()).toMatchObject({ status: 'paused', reason: 'rights' })
    expect(context.list()).toHaveLength(0)
    ok(await context.activate())
    expect(context.row()).toMatchObject({ status: 'active' })
  })

  it('aktiviert nicht mit den Rechten eines früheren Plans', async () => {
    const context = await setup()
    ok(await context.monitor.triggers.deactivate('file'))
    const plan = await context.plan()
    context.source.fingerprint = 'wider'
    const keys = plan.permissions.map((row) => row.key)
    expect(await context.monitor.triggers.activate({ plan, values: {}, keys })).toEqual({ reason: 'denied' })
    expect(context.row()).toBeUndefined()
  })
})

describe('Aktivierungen von vor workflows/74', () => {
  /** Nimmt der Ablage den Nachweis der neuen Zustimmung, wie sie eine ältere Fassung der App schrieb. */
  function forget() {
    const file = join(directory, 'workflow-triggers.json')
    const stored = JSON.parse(readFileSync(file, 'utf8')) as { entries: Array<Record<string, unknown>> }
    expect(stored.entries).toMatchObject([{ unattended: true }])
    for (const entry of stored.entries) delete entry['unattended']
    writeFileSync(file, JSON.stringify(stored))
  }
  const agent = {
    ...shape,
    id: 'agent',
    kind: 'prompt' as const,
    settings: { prompt: 'Arbeite', rights: 'workspace', completion: 'confirmation' }
  }

  const timed = { kind: 'schedule', minutes: 1, missed: 'latest', limit: 1 }

  async function old(trigger: Record<string, unknown>, ...extra: [] | [WorkflowNode]) {
    const context = harness(directory, trigger, undefined, ...extra)
    ok(await context.activate())
    forget()
    return { ...context, monitor: context.fresh(), context }
  }
  const row = (monitor: ReturnType<typeof harness>['monitor']) => ok(monitor.triggers.status()).entries[0]

  it('setzt mit einem Agentenschritt beim Öffnen einmal mit rights aus und läuft nach dem Einschalten', async () => {
    const { monitor, context } = await old(timed, agent)
    await monitor.open()
    expect(row(monitor)).toMatchObject({ status: 'paused', reason: 'rights' })
    ok(await context.activate(monitor))
    await monitor.open()
    expect(row(monitor)).toMatchObject({ status: 'active' })
    context.source.now += 60_000
    await monitor.tick()
    await vi.waitFor(() => expect(context.list()).toHaveLength(1))
  })

  it('gilt ohne Auskunft über Starts ohne Menschen als nicht erlaubt, beim Einschalten und vor jedem Start', async () => {
    const context = harness(directory, timed, undefined, agent)
    ok(await context.activate())
    context.source.unattended = undefined
    const monitor = context.fresh()
    expect(await context.activate(monitor)).toEqual({ reason: 'unattended' })
    context.source.now += 60_000
    await monitor.tick()
    expect(row(monitor)).toMatchObject({ status: 'paused', reason: 'unattended' })
    expect(context.list()).toEqual([])
  })

  it('startet auch zum nächsten Termin nichts, wenn niemand die Umgebung neu öffnete', async () => {
    const { monitor, source, list } = await old(timed, agent)
    source.now += 2 * 60_000
    await monitor.tick()
    expect(row(monitor)).toMatchObject({ status: 'paused', reason: 'rights' })
    expect(list()).toHaveLength(0)
  })

  it('läuft ohne Agentenschritt unverändert weiter', async () => {
    const { monitor, context } = await old({ kind: 'event', event: 'ticket.moved' })
    await monitor.open()
    await context.deliver('ticket.moved', moved, monitor)
    await vi.waitFor(() => expect(context.list()).toHaveLength(1))
    expect(row(monitor)).toMatchObject({ status: 'active' })
  })
})
