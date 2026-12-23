import { jsonWorkflows } from '@src/main/adapters/app-data/workflow-profile'
/**
 * Ein Laufmonitor mit Auslöser für die Tests der Auslöser (architecture/129): ein aufzeichnender Sink, dessen
 * Ereignisse auch im Journal stehen (`since`), eine Quelle mit zählendem `read`, und `deliver`, das ein Ereignis meldet
 * und den Monitor damit weckt, wie der Strom des Hauptprozesses es täte.
 */
import { vi } from 'vitest'
import { join } from 'node:path'
import { createAppData } from '@src/main/adapters/app-data'
import { createRunMonitor, type WorkflowExecutor } from '@src/main/workflows'
import type { EventSink } from '@src/main/ports/event-sink'
import { absolutePath } from '@src/shared/brands'
import { eventOwner, type CoreEvent, type CoreEventName } from '@src/shared/contract/events'
import type { WorkflowDefinition, WorkflowNode } from '@src/shared/workflows/model'
import { recordingEvents } from '@tests/fakes/event-sink'
import { memoryJournal } from '@tests/fakes/event-journal'

export const shape = { x: 1, y: 1, width: 20, height: 30 }
export const version = { id: 'def', version: '1' }
export const environment = absolutePath('/a')

export function ok<T extends object>(result: T): Exclude<T, { reason: string }>
export function ok(result: object) {
  if ('reason' in result) throw new Error(String(result.reason))
  return result
}

/** Ein Workflow: Start mit `trigger`, eine Aufgabe für einen Menschen (mit `wait` ohne Session), Ende. */
export function definition(trigger: Record<string, unknown>, wait?: Record<string, unknown>, extra?: WorkflowNode) {
  const node: WorkflowDefinition = {
    ...version,
    name: 'Test',
    nodes: [
      { ...shape, id: 'start', kind: 'start', settings: { trigger } },
      { ...shape, id: 'job', kind: 'human', settings: { completion: wait ? 'result' : 'confirmation', wait } },
      ...(extra ? [extra] : []),
      { ...shape, id: 'end', kind: 'end' }
    ],
    lanes: [],
    flows: [
      { id: 'one', sourceId: 'start', targetId: 'job' },
      { id: 'two', sourceId: 'job', targetId: extra ? extra.id : 'end' },
      ...(extra ? [{ id: 'three', sourceId: extra.id, targetId: 'end' }] : [])
    ]
  }
  return node
}

export function harness(
  directory: string,
  trigger: Record<string, unknown>,
  wait?: Record<string, unknown>,
  extra?: WorkflowNode
) {
  const document = {
    definition: definition(trigger, wait, extra),
    file: 'file',
    revision: 'one',
    metadata: { targetNamespace: 'test' }
  }
  const actor: WorkflowExecutor = {
    available: () => true,
    execute: vi.fn(async () => ({ value: { kind: 'complete' as const } }))
  }
  const source = { refreshTickets: vi.fn(), now: 1_000_000, stamp: 'baseline', fingerprint: 'allowed', reads: 0 }
  const sink = recordingEvents()
  const journal = memoryJournal()
  const record = () => {
    const last = sink.events.at(-1)
    if (last) journal.deliver(last)
    return last
  }
  const events = {
    publish: ((name: CoreEventName, payload: unknown) => {
      sink.publish(name as never, payload as never)
      record()
    }) as EventSink['publish']
  }
  const fresh = () =>
    createRunMonitor({
      data: jsonWorkflows(createAppData((name) => join(directory, name))),
      environment,
      library: { version: async () => document },
      executors: [actor],
      events,
      authority: () => ({ allowed: true, level: 'full', connected: true, fingerprint: source.fingerprint }),
      changed: vi.fn(),
      triggers: {
        now: () => source.now,
        read: async () => {
          source.reads++
          return source.stamp
        },
        refreshTickets: source.refreshTickets,
        latest: () => sink.events.at(-1)?.id,
        since: (cursor) => journal.since(cursor)
      }
    })
  const monitor = fresh()
  const plan = async () => ok(await monitor.preview(version)).plan
  async function activate(target = monitor) {
    const p = await plan()
    return target.triggers.activate({ plan: p, values: {}, keys: p.permissions.map((row) => row.key) })
  }
  /** Meldet ein Ereignis, ohne einen Monitor zu wecken: Die App war zu, oder kein Fenster zeigte die Umgebung. */
  function happen(name: CoreEventName, payload: Record<string, string>): CoreEvent {
    if (eventOwner(name) === 'core') sink.publish(name as never, payload as never)
    else sink.publishPlugin(name, payload)
    const event = record()
    if (!event) throw new Error('Ereignis fehlt')
    return event
  }
  /** Meldet ein Ereignis und weckt den Monitor damit. */
  async function deliver(name: CoreEventName, payload: Record<string, string>, target = monitor) {
    const event = happen(name, payload)
    await target.wake(event)
    return event
  }
  const list = () => ok(monitor.list()).items
  return { monitor, fresh, source, actor, document, plan, activate, list, sink, journal, happen, deliver }
}
