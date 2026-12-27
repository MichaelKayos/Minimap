import { scanWait } from '@src/main/workflows/triggers/wait-journal'
import { ownRun } from '@src/main/workflows/triggers/events'
import { eventIdOf } from '@src/shared/brands'
import { jsonWorkflows } from '@src/main/adapters/app-data/workflow-profile'
import { afterEach, beforeEach, describe, it, expect, vi } from 'vitest'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { createAppData } from '@src/main/adapters/app-data'
import { createWorkflowRuns } from '@src/main/workflows'
import { createActivations } from '@src/main/workflows/triggers/storage'
import type { WorkflowNode } from '@src/shared/workflows/model'
import { readBpmn } from '@src/shared/workflows/bpmn'
import { triggerOf } from '@src/shared/workflows/triggers'
import { expectEvent } from '@tests/fakes/event-sink'
import { environment, harness, ok, shape, version } from './trigger-harness'

// Jeder Fall schreibt Ablage und Laufjournal auf die Platte; unter Last dauert das mehrere Sekunden.
vi.setConfig({ testTimeout: 20_000 })

let directory = ''
beforeEach(() => {
  directory = mkdtempSync(join(tmpdir(), 'event-triggers-'))
})
afterEach(() => rmSync(directory, { recursive: true, force: true }))

const moved = { environment: '/a', ticket: '.scratch/a/issues/01-a.md', from: 'backlog', to: 'done' }
const own = 'c'.repeat(40)
const foreign = 'd'.repeat(40)
const head = (to: string) => ({ environment: '/a', checkout: '', from: 'a'.repeat(40), to, branch: 'main' })
const runsOf = () => createWorkflowRuns(jsonWorkflows(createAppData((name) => join(directory, name))), environment)
const rows = () =>
  createActivations(jsonWorkflows(createAppData((name) => join(directory, name))), environment).read()?.entries ?? []

describe('Auslöser kind: event (architecture/129)', () => {
  it.each([
    ['workflow.run-ended', false],
    ['workflow.task-started', false],
    ['workflow.activation-changed', true],
    ['git.head-moved', true],
    ['ext.demo.done', true]
  ] as const)('prüft run nur für Laufereignisse: %s', (name, expected) => {
    expect(ownRun({ name, id: eventIdOf('a', 1), at: 1, payload: { run: 'finished' } }, [])).toBe(expected)
  })

  it('startet bei einem eigenen Feld run nur im gebundenen Ordner', async () => {
    const context = harness(directory, { kind: 'event', event: 'ext.demo.done' })
    ok(await context.activate())
    const event = {
      name: 'ext.demo.done',
      id: eventIdOf('a', 1),
      at: 1,
      payload: { run: 'finished', environment: '/b' }
    }
    await context.monitor.wake(event)
    expect(context.list()).toHaveLength(0)
    await context.monitor.wake({ ...event, origin: { version: 1, environment } })
    await vi.waitFor(() => expect(context.list()).toHaveLength(1))
  })

  it('ticket.created startet nur einen freigegebenen Folgeauftrag und liest nach einer Lücke das Board neu', async () => {
    const context = harness(directory, { kind: 'event', event: 'ticket.created' })
    const payload = { environment, ticket: moved.ticket }
    const initial = context.happen('ticket.created', payload)
    ok(await context.activate())
    await context.monitor.wake(initial)
    await context.deliver('ticket.created', { ...payload, environment: '/b' })
    const event = context.happen('ticket.created', payload)
    await context.monitor.wake({ ...event, payload: { ticket: moved.ticket } })
    await context.monitor.wake({ ...event, id: eventIdOf('old', 99) })
    expect(context.list()).toHaveLength(0)
    await Promise.all([context.monitor.wake(event), context.monitor.wake(event)])
    await vi.waitFor(() => expect(context.list()).toHaveLength(1))
    const missed = context.happen('ticket.created', payload)
    context.journal.events.splice(0)
    const reopened = context.fresh()
    await reopened.open()
    expect(context.source.refreshTickets).toHaveBeenCalledTimes(1)
    await reopened.wake(missed)
    expect(context.list()).toHaveLength(1)
  })

  it('startet einmal je passendem Ereignis und meldet trigger: event; ein anderes where startet nichts', async () => {
    const context = harness(directory, { kind: 'event', event: 'ticket.moved', where: { to: 'done' } })
    ok(await context.activate())
    await context.deliver('ticket.moved', { ...moved, to: 'review' })
    await context.deliver('ticket.changed', { environment: '/a', ticket: moved.ticket })
    await context.deliver('ticket.moved', { ...moved, environment: '/b' })
    expect(context.list()).toHaveLength(0)
    const event = await context.deliver('ticket.moved', moved)
    await context.monitor.wake(event)
    await vi.waitFor(() => expect(context.list()).toHaveLength(1))
    expectEvent(context.sink, 'workflow.run-started', { workflow: 'def', trigger: 'event' })
    await context.deliver('ticket.moved', moved)
    await vi.waitFor(() => expect(context.list()).toHaveLength(2))
  })

  it('weist ein where zurück, das nicht zur Nutzlast passt', async () => {
    const context = harness(directory, { kind: 'event', event: 'ticket.moved', where: { column: 'done' } })
    expect(await context.monitor.preview(version)).toEqual({ reason: 'denied' })
  })

  it('startet sich nicht über das Ende des eigenen Laufs, wohl über das eines anderen', async () => {
    const context = harness(directory, { kind: 'event', event: 'workflow.run-ended', where: { outcome: 'completed' } })
    ok(await context.activate())
    const p = await context.plan()
    ok(await context.monitor.start({ plan: p, keys: p.permissions.map((r) => r.key), values: {} }))
    const ended = () => context.sink.events.filter((event) => event.name === 'workflow.run-ended')
    await vi.waitFor(() => expect(ended()).toHaveLength(1))
    for (const event of ended()) await context.monitor.wake(event)
    expect(context.list()).toHaveLength(1)
    const { nodes } = context.document.definition
    const ends = [nodes[0], nodes.at(-1)].flatMap((node) => (node ? [node] : []))
    const flows = [{ id: 'f', sourceId: 'start', targetId: 'end' }]
    ok(runsOf().start({ ...context.document.definition, id: 'other', nodes: ends, flows }, 'x'))
    // Eine identische Kennung in einem anderen Projekt darf den lokalen Lauf nicht auslösen.
    await context.deliver('workflow.run-ended', { environment: '/b', run: 'x', outcome: 'completed' })
    await context.deliver('workflow.run-ended', { run: 'x', outcome: 'completed' })
    expect(context.list()).toHaveLength(2)
    await context.deliver('workflow.run-ended', { environment, run: 'x', outcome: 'completed' })
    // Der Lauf von `other` und der ausgelöste.
    await vi.waitFor(() => expect(context.list()).toHaveLength(3))
  })
})

const fixtures = import.meta.glob<string>('../../../../../fixtures/workflows/triggers/*.bpmn', {
  query: '?raw',
  import: 'default',
  eager: true
})
function stored(kind: string) {
  const read = readBpmn(fixtures[`../../../../../fixtures/workflows/triggers/${kind}.bpmn`] ?? '')
  const trigger = 'reason' in read ? undefined : triggerOf(read.definition)
  if (!trigger) throw new Error('Fixture fehlt')
  return trigger
}

describe('Gespeicherte Definitionen mit Kurzform starten wie vorher', () => {
  const ticket = '.scratch/board/issues/01-start.md'
  it.each([
    ['file', 'old', 'new', 'files.changed', { environment: '/a', folder: 'docs' }],
    ['feature', 'missing', 'exists', 'files.changed', { environment: '/a', folder: '.scratch/board' }],
    ['ticket', 'other', 'ready', 'ticket.moved', { environment: '/a', ticket, from: 'backlog', to: 'ready' }],
    ['git', 'a'.repeat(40), foreign, 'git.head-moved', head(foreign)]
  ] as const)('%s', async (kind, before, after, name, payload) => {
    const context = harness(directory, stored(kind))
    context.source.stamp = before
    ok(await context.activate())
    await context.deliver(name, payload)
    expect(context.list()).toHaveLength(0)
    context.source.stamp = after
    await context.deliver(name, payload)
    await vi.waitFor(() => expect(context.list()).toHaveLength(1))
    await context.deliver(name, payload)
    expect(context.list()).toHaveLength(1)
  })
  it('completion', async () => {
    const context = harness(directory, stored('completion'))
    ok(await context.activate())
    const { nodes } = context.document.definition
    const ends = [nodes[0], nodes.at(-1)].flatMap((node) => (node ? [node] : []))
    const flows = [{ id: 'f', sourceId: 'start', targetId: 'end' }]
    ok(runsOf().start({ ...context.document.definition, id: 'Upstream', nodes: ends, flows }, 'up'))
    await context.deliver('workflow.run-ended', { environment, run: 'up', outcome: 'completed' })
    await vi.waitFor(() => expect(context.list()).toHaveLength(2))
    expectEvent(context.sink, 'workflow.run-started', { trigger: 'completion', source: 'up' })
  })
})

describe('Kein Abfragen an der Uhr', () => {
  it.each([
    { kind: 'file', path: 'docs/a.md' },
    { kind: 'git' },
    { kind: 'ticket', path: '.scratch/a/issues/01-a.md' }
  ])('liest beim tick keinen Zustand für $kind', async (trigger) => {
    const context = harness(directory, trigger, { kind: 'file', path: 'docs/b.md' })
    ok(await context.activate())
    const p = await context.plan()
    ok(await context.monitor.start({ plan: p, keys: p.permissions.map((r) => r.key), values: {} }))
    await vi.waitFor(() => expect(context.list()[0]?.run.checkpoints.at(-1)?.state.status).toBe('waiting'))
    const before = context.source.reads
    context.source.stamp = 'changed'
    context.source.now += 3_600_000
    await context.monitor.tick()
    await context.monitor.tick()
    expect(context.source.reads).toBe(before)
    expect(context.list()).toHaveLength(1)
  })
})

describe('Nachholen beim Öffnen der Umgebung', () => {
  it('startet für eine Änderung bei geschlossener App genau einen Lauf, auch mit nachgelesenem Ereignis', async () => {
    const context = harness(directory, { kind: 'file', path: 'docs/a.md' })
    ok(await context.activate())
    context.source.stamp = 'while-closed'
    const missed = context.happen('files.changed', { environment: '/a', folder: 'docs' })
    const reopened = context.fresh()
    await reopened.open()
    await vi.waitFor(() => expect(context.list()).toHaveLength(1))
    await reopened.wake(missed)
    await reopened.open()
    expect(context.list()).toHaveLength(1)
  })

  it('vergleicht auch eine Änderung ohne Ereignis (kein Fenster zeigte die Umgebung)', async () => {
    const context = harness(directory, { kind: 'git' })
    ok(await context.activate())
    context.source.stamp = foreign
    await context.fresh().open()
    await vi.waitFor(() => expect(context.list()).toHaveLength(1))
  })

  it('liest für kind: event verpasste Ereignisse über den Cursor nach, je passendem einen Lauf', async () => {
    const context = harness(directory, { kind: 'event', event: 'ticket.moved', where: { to: 'done' } })
    context.happen('ticket.created', { environment: '/a', ticket: moved.ticket })
    ok(await context.activate(undefined, 2))
    context.happen('ticket.moved', moved)
    context.happen('ticket.moved', { ...moved, to: 'review' })
    context.happen('ticket.moved', { ...moved, ticket: '.scratch/a/issues/02-b.md' })
    const reopened = context.fresh()
    await reopened.open()
    await vi.waitFor(() => expect(context.list()).toHaveLength(2))
    await reopened.open()
    expect(context.list()).toHaveLength(2)
  })

  it('reserviert bei überlappenden Seiten des Betriebsjournals jede Ticket-ID nur einmal', async () => {
    const context = harness(directory, { kind: 'event', event: 'ticket.created' })
    const payload = { environment, ticket: moved.ticket }
    context.happen('ticket.created', payload)
    ok(await context.activate(undefined, 2))
    const first = context.happen('ticket.created', payload)
    const second = context.happen('ticket.created', { ...payload, ticket: '.scratch/a/issues/02-b.md' })
    vi.spyOn(context.journal, 'since')
      .mockResolvedValueOnce({ events: [first], more: true })
      .mockResolvedValueOnce({ events: [first, second], more: false })
    const reopened = context.fresh()
    await reopened.open()
    await reopened.wake(second)
    expect(context.list()).toHaveLength(2)
  })

  it('startet bei abgelaufenem Cursor nichts nach und hört danach weiter', async () => {
    const context = harness(directory, { kind: 'event', event: 'ticket.moved' })
    context.happen('ticket.created', { environment: '/a', ticket: moved.ticket })
    ok(await context.activate())
    context.happen('ticket.moved', moved)
    // Das Journal hielt den Cursor nicht mehr.
    context.journal.events.splice(0, context.journal.events.length)
    const reopened = context.fresh()
    await reopened.open()
    expect(context.list()).toHaveLength(0)
    expect(rows()[0]?.cursor).toBe(context.sink.events.at(-1)?.id)
    await context.deliver('ticket.moved', moved, reopened)
    await vi.waitFor(() => expect(context.list()).toHaveLength(1))
  })
})

describe('Wartepunkt nach dem Öffnen', () => {
  const signal = (index: number, run: string) => ({
    id: eventIdOf('boot', index),
    at: 1,
    name: 'workflow.run-ended',
    payload: { environment, run, outcome: 'completed' }
  })

  it('nimmt nur den lokalen Lauf auf der zweiten Seite und antwortet trotz Wiederholung einmal', async () => {
    const context = harness(directory, { kind: 'manual' }, { kind: 'event', event: 'workflow.run-ended' })
    const plan = await context.plan()
    const { runId } = ok(await context.monitor.start({ plan, keys: plan.permissions.map((p) => p.key), values: {} }))
    const state = () => context.list()[0]?.run.checkpoints.at(-1)?.state.status
    await vi.waitFor(() => expect(state()).toBe('waiting'))
    const foreign = signal(2, 'fremd')
    const local = signal(3, runId)
    await context.monitor.wake({ ...local, payload: { ...local.payload, environment: '/b' } })
    await context.monitor.wake(foreign)
    expect(state()).toBe('waiting')
    const read = vi
      .spyOn(context.journal, 'since')
      .mockResolvedValueOnce({ events: [foreign], more: true })
      .mockResolvedValueOnce({ events: [foreign, local, local], more: false })
    const opened = context.fresh()
    await opened.open()
    expect(read).toHaveBeenCalledTimes(2)
    expect(read.mock.lastCall?.[0]).toBe(foreign.id)
    await vi.waitFor(() => expect(state()).toBe('completed'))
    const count = context.list()[0]?.run.checkpoints.length
    await opened.open()
    await opened.wake(local)
    expect(context.list()[0]?.run.checkpoints.length).toBe(count)
  })

  it('holt zwei wartende parallele Zweige nach einer einzigen Öffnung je einmal nach', async () => {
    const wait = (to: string) => ({ kind: 'event', event: 'ticket.moved', where: { to } })
    const context = harness(directory, { kind: 'manual' }, wait('done'), {
      ...shape,
      id: 'second',
      kind: 'human',
      settings: { completion: 'result', wait: wait('review') }
    })
    const definition = context.document.definition
    definition.nodes.push({ ...shape, id: 'fork', kind: 'parallel' }, { ...shape, id: 'join', kind: 'parallel' })
    definition.flows = (
      [
        ['start', 'fork'],
        ['fork', 'job'],
        ['fork', 'second'],
        ['job', 'join'],
        ['second', 'join'],
        ['join', 'end']
      ] as const
    ).map(([sourceId, targetId], i) => ({ id: 'f' + i, sourceId, targetId }))
    const plan = await context.plan()
    ok(await context.monitor.start({ plan, keys: plan.permissions.map((p) => p.key), values: {} }))
    const state = () => context.list()[0]?.run.checkpoints.at(-1)?.state
    const waiting = () => state()?.pending.filter((p) => p.status === 'waiting').length
    await vi.waitFor(() => expect(waiting()).toBe(2))
    context.happen('ticket.moved', moved)
    context.happen('ticket.moved', { ...moved, to: 'review' })
    const opened = context.fresh()
    await opened.open()
    await vi.waitFor(() => expect(waiting()).toBe(1))
    await opened.tick()
    await vi.waitFor(() => expect(state()?.status).toBe('completed'))
    const count = context.list()[0]?.run.checkpoints.length
    await opened.tick()
    expect(context.list()[0]?.run.checkpoints.length).toBe(count)
  })

  it('liefert für Ablauf und Stillstand einen Grund statt einer Antwort', async () => {
    const cursor = eventIdOf('boot', 1)
    await expect(
      scanWait(
        cursor,
        async () => ({ reason: 'expired' }),
        () => true
      )
    ).resolves.toEqual({ reason: 'expired' })
    await expect(
      scanWait(
        cursor,
        async () => ({ events: [signal(1, 'eigener')], more: true }),
        () => true
      )
    ).resolves.toEqual({ reason: 'stalled' })
  })

  it('setzt nach dem Seitenlimit an der letzten geprüften Kennung fort', async () => {
    const matches = signal(22, 'eigener')
    let index = 1
    const first = await scanWait(
      eventIdOf('boot', 1),
      async () => ({ events: [signal(++index, 'fremd')], more: true }),
      () => false
    )
    if (!('cursor' in first)) throw Error('Fortsetzung fehlt')
    expect(first).toEqual({ reason: 'limit', cursor: eventIdOf('boot', 21) })
    await expect(
      scanWait(
        first.cursor,
        async () => ({ events: [matches], more: false }),
        () => true
      )
    ).resolves.toEqual({ match: matches })
  })
})

describe('Pfade außerhalb des Wächters', () => {
  it('setzt eine gespeicherte Aktivierung mit unwatched-path aus', async () => {
    const context = harness(directory, { kind: 'file', path: 'docs/a.md' })
    ok(await context.activate())
    const store = createActivations(jsonWorkflows(createAppData((name) => join(directory, name))), environment)
    const [row] = rows()
    if (!row) throw new Error('Aktivierung fehlt')
    expect(store.replace(row, { trigger: { kind: 'file', path: '.minimap/notes.md' } })).toBeDefined()
    await context.monitor.tick()
    expect(ok(context.monitor.triggers.status()).entries[0]).toMatchObject({
      status: 'paused',
      reason: 'unwatched-path'
    })
  })

  it('aktiviert keinen Auslöser auf einen solchen Pfad', async () => {
    const context = harness(directory, { kind: 'file', path: 'node_modules/x/index.js' })
    expect(await context.activate()).toEqual({ reason: 'invalidDefinition' })
  })
})

describe('Zyklen über das Laufjournal', () => {
  const commit: WorkflowNode = {
    ...shape,
    id: 'commit',
    kind: 'service',
    settings: { rights: 'full', action: { kind: 'git', target: 'commit:HEAD', message: 'x' }, completion: 'result' }
  }

  it('startet nicht auf den eigenen Commit, wohl auf einen fremden', async () => {
    const context = harness(directory, { kind: 'git' }, undefined, commit)
    ok(await context.activate())
    ok(runsOf().start(context.document.definition, 'own-run', { values: { 'commit.head': own } }))
    context.source.stamp = own
    await context.deliver('git.head-moved', head(own))
    expect(context.list()).toHaveLength(1)
    context.source.stamp = foreign
    await context.deliver('git.head-moved', head(foreign))
    await vi.waitFor(() => expect(context.list()).toHaveLength(2))
  })

  it('aktiviert keinen Workflow, der das Ticket seines eigenen Ereignisses schreibt', async () => {
    const comment: WorkflowNode = {
      ...shape,
      id: 'note',
      kind: 'service',
      settings: { action: { kind: 'ticket', target: moved.ticket, text: 'x' }, completion: 'result' }
    }
    for (const trigger of [
      { kind: 'event', event: 'ticket.changed' },
      { kind: 'ticket', path: moved.ticket }
    ]) {
      const context = harness(directory, trigger, undefined, comment)
      expect(await context.activate()).toEqual({ reason: 'loop' })
    }
  })

  it('prüft git.status-changed weiter bei der Aktivierung, nicht zur Laufzeit', async () => {
    const context = harness(directory, { kind: 'event', event: 'git.status-changed' }, undefined, commit)
    expect(await context.activate()).toEqual({ reason: 'loop' })
  })

  it('startet nicht auf das Ende eines Laufs einer anderen Umgebung', async () => {
    const context = harness(directory, { kind: 'event', event: 'workflow.run-ended' })
    ok(await context.activate())
    await context.deliver('workflow.run-ended', { environment: '/b', run: 'elsewhere', outcome: 'completed' })
    expect(context.list()).toHaveLength(0)
  })

  it('erkennt den eigenen Commit auch für kind: event auf git.head-moved', async () => {
    const context = harness(directory, { kind: 'event', event: 'git.head-moved' }, undefined, commit)
    ok(await context.activate())
    ok(runsOf().start(context.document.definition, 'own-run', { values: { 'commit.head': own } }))
    await context.deliver('git.head-moved', head(own))
    expect(context.list()).toHaveLength(1)
    await context.deliver('git.head-moved', head(foreign))
    await vi.waitFor(() => expect(context.list()).toHaveLength(2))
  })
})
