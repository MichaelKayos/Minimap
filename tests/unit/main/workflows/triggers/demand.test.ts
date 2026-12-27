/** Ob etwas in der Umgebung den Stand der Pull Requests braucht (workflows/71). */
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createAppData } from '@src/main/adapters/app-data'
import { jsonWorkflows } from '@src/main/adapters/app-data/workflow-profile'
import { autopilotOnPulls, awaitsPulls } from '@src/main/workflows'
import { absolutePath } from '@src/shared/brands'
import { failingAppData } from '@tests/fakes/app-data'
import { environment, harness, ok } from './trigger-harness'

let directory = ''
beforeEach(() => {
  directory = mkdtempSync(join(tmpdir(), 'event-demand-'))
})
afterEach(() => rmSync(directory, { recursive: true, force: true }))

const profile = () => jsonWorkflows(createAppData((name) => join(directory, name)))
const awaits = (at = environment) => awaitsPulls(profile(), at)
const listens = () => autopilotOnPulls(profile(), environment)
const opened = { kind: 'event', event: 'pull-requests.opened' }

describe('Bedarf an Ereignissen', () => {
  it('besteht mit einer aktiven Aktivierung in dieser Umgebung und endet mit ihr', async () => {
    const { activate, monitor } = harness(directory, opened)
    expect(awaits()).toBe(false)
    ok(await activate())
    expect(awaits()).toBe(true)
    expect(listens()).toBe(true)
    expect(awaits(absolutePath('/b'))).toBe(false)
    ok(await monitor.triggers.deactivate('file'))
    expect(awaits()).toBe(false)
  })

  it('besteht nicht mit einem Auslöser auf ein anderes Ereignis', async () => {
    const { activate } = harness(directory, { kind: 'event', event: 'ticket.moved' })
    ok(await activate())
    expect(awaits()).toBe(false)
  })

  it('besteht, solange ein Lauf auf ein solches Ereignis wartet', async () => {
    const context = harness(directory, { kind: 'event', event: 'ticket.moved' }, opened)
    const plan = await context.plan()
    ok(await context.monitor.start({ plan, keys: plan.permissions.map((entry) => entry.key), values: {} }))
    await vi.waitFor(() => expect(awaits()).toBe(true))
    // Ein wartender Lauf liest, aber nur ein Autopilot erlaubt das Schreiben von selbst (workflows/85).
    expect(listens()).toBe(false)
    const run = context.list()[0]?.run
    const sequence = run?.checkpoints.at(-1)?.sequence ?? 0
    ok(await context.monitor.control({ kind: 'cancel', runId: run?.runId ?? '', sequence }))
    expect(awaits()).toBe(false)
  })

  it('ist unbekannt, wenn die Ablage nicht lesbar ist', () => {
    expect(awaitsPulls(jsonWorkflows(failingAppData({ read: 'io' })), environment)).toBeUndefined()
  })
})
