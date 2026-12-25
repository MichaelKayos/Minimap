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
import type { AtomicStore } from '@src/main/ports/atomic-store'
import type { EventSink } from '@src/main/ports/event-sink'
import type { WorkflowProfile } from '@src/main/ports/workflow-profile'
import type { ClaimTicket } from '@src/main/ports/ticket-claims'
import { absolutePath } from '@src/shared/brands'
import type { LibraryProblem } from '@src/shared/contract/workflows'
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
    metadata: { targetNamespace: 'test' },
    /** Später veröffentlichte Fassungen desselben Workflows. */
    newer: [] as string[]
  }
  const entryOf = (name: string) => ({
    file: 'file-' + name,
    revision: name,
    id: version.id,
    name: 'Test',
    version: name,
    archived: false,
    preview: { nodes: [], flows: [] }
  })
  const actor: WorkflowExecutor = {
    available: () => true,
    execute: vi.fn(async () => ({ value: { kind: 'complete' as const } }))
  }
  const source = {
    refreshTickets: vi.fn(),
    now: 1_000_000,
    stamp: 'baseline' as string | undefined,
    fingerprint: 'allowed',
    reads: 0,
    /** Ob der Anbieter startet, und ob Minimap das noch prüft. */
    connected: true,
    checking: false,
    /** Ob Agenten ohne Menschen starten; `undefined`: Niemand gibt darüber Auskunft. */
    unattended: (() => true) as (() => boolean) | undefined,
    /** Warum die Datei der Fassung gerade nicht zu lesen ist. */
    broken: undefined as LibraryProblem['reason'] | undefined,
    /** Ob gerade nur eine Fastlane starten darf (workflows/88); diese Umgebung hat keine. */
    held: false,
    turn: 'free' as 'later' | 'free',
    /** Welche Ablagen gerade nicht lesbar sind. */
    unreadable: new Set<keyof WorkflowProfile>()
  }
  /** Der Anschluss, der ein Ticket reserviert (workflows/28); ab Werk frei. */
  const claims = {
    claim: vi.fn(async (_ticket: string): ReturnType<ClaimTicket> => ({ dispose: vi.fn() }))
  }
  function profile(): WorkflowProfile {
    const stored = jsonWorkflows(createAppData((name) => join(directory, name)))
    const guarded = <T>(name: keyof WorkflowProfile, store: AtomicStore<T>): AtomicStore<T> => ({
      read: () => (source.unreadable.has(name) ? { reason: 'unavailable' } : store.read()),
      change: (apply) => (source.unreadable.has(name) ? 'unavailable' : store.change(apply))
    })
    return {
      ...stored,
      runs: guarded('runs', stored.runs),
      policy: guarded('policy', stored.policy),
      triggers: guarded('triggers', stored.triggers)
    }
  }
  const sink = recordingEvents('test', () => source.now)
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
  const lane = {
    turnOf: () => source.turn,
    beside: () => [],
    leads: () => false,
    holds: () => source.held,
    started: () => undefined,
    attach: () => undefined,
    spare: () => undefined,
    settle: async () => undefined
  }
  const fresh = () =>
    createRunMonitor({
      lane,
      data: profile(),
      environment,
      library: {
        version: async () => (source.broken ? { reason: 'binding', entry: '.minimap/workflows' } : document),
        list: async () => ({
          items: [...(source.broken ? [] : [version.version]), ...document.newer].map(entryOf),
          problems: source.broken && source.broken !== 'missing' ? [{ reason: source.broken, entry: 'file' }] : []
        })
      },
      checking: () => source.checking,
      unattended: source.unattended,
      executors: [actor],
      events,
      authority: () => ({ allowed: true, level: 'full', connected: source.connected, fingerprint: source.fingerprint }),
      changed: vi.fn(),
      claimTicket: (ticket) => claims.claim(ticket),
      triggers: {
        now: () => source.now,
        read: async () => {
          source.reads++
          return source.stamp
        },
        refreshTickets: source.refreshTickets,
        latest: () => sink.events.at(-1)?.id,
        since: (cursor, keep) => journal.since(cursor, keep)
      }
    })
  const monitor = fresh()
  const plan = async () => ok(await monitor.preview(version)).plan
  /** Ohne `parallel` arbeitet höchstens ein Lauf zugleich (workflows/74). */
  async function activate(target = monitor, parallel?: number) {
    const p = await plan()
    const keys = p.permissions.map((row) => row.key)
    return target.triggers.activate({ plan: p, values: {}, keys, parallel })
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
  return { monitor, fresh, claims, source, actor, document, plan, activate, list, sink, journal, happen, deliver }
}
