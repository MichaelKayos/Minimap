/** Wann ein Vorkommnis starten darf (workflows/74): Zuweisung, Alter des Lesens, geschlossener Pull Request, Ablage. */
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import * as v from 'valibot'
import { expect, it, onTestFinished } from 'vitest'
import type { WatchedPull } from '@src/main/ports/pull-request-watch'
import { admission, assignmentOf } from '@src/main/workflows/triggers/admission'
import { queued, type Deferred } from '@src/main/workflows/triggers/deferred'
import type { Activation } from '@src/main/workflows/triggers/storage'
import type { WorkflowRun } from '@src/shared/workflows/journal'
import { pullOriginSchema } from '@src/shared/workflows/pull-origin'
import { pull } from '@tests/fakes/watched-pulls'
import { definition, environment, harness, ok, shape } from './trigger-harness'

const MINUTE = 60_000
const originOf = (number: string) => v.parse(pullOriginSchema, { number, branch: 'feature/' + number })
const origin = originOf('2')
const assignment = (changes: Partial<WatchedPull>, login: string | null = 'kim', now = 0) =>
  assignmentOf(
    origin,
    { latest: () => ({ at: 0, until: 10 * MINUTE, login, pulls: [pull(2, changes)] }), read: async () => true },
    environment,
    now
  )

it.each([
  ['start', {}],
  ['start', { assignees: ['KIM'] }],
  ['drop', { assignees: ['kim', 'alex'] }],
  ['drop', { fork: true }],
  ['wait', { assignees: null }],
  ['drop', { open: false, merged: true }],
  ['drop', { open: false, assignees: ['alex'] }]
] as const)('ein Vorkommnis ergibt %s bei %j', (expected, changes) => {
  expect(assignment(changes as Partial<WatchedPull>)).toBe(expected)
})

it('prüft nach dem Merge dieselbe Zuweisung und wartet, bis der Pull Request gelesen ist', () => {
  const merged = v.parse(pullOriginSchema, { number: '2', branch: 'feature/2', mergedInto: 'main' })
  const facts = (...pulls: WatchedPull[]) => ({
    latest: () => ({ at: 0, until: 10 * MINUTE, login: 'kim', pulls }),
    read: async () => true
  })
  const closed = { open: false, merged: true }
  expect(assignmentOf(merged, facts(pull(2, closed)), environment, 0)).toBe('start')
  expect(assignmentOf(merged, facts(pull(2, { ...closed, assignees: ['alex'] })), environment, 0)).toBe('drop')
  expect(assignmentOf(merged, facts(), environment, 0)).toBe('wait')
  expect(assignmentOf(origin, facts(), environment, 0)).toBe('drop')
})

it('wartet ohne Login, ohne die Erweiterung und bei einem alten Lesen', () => {
  expect(assignment({}, null)).toBe('wait')
  expect(assignment({}, 'kim', 11 * MINUTE)).toBe('wait')
  expect(assignmentOf(origin, undefined, environment, 0)).toBe('wait')
})

it('behält je Pull Request das jüngste und lässt nichts still fallen', () => {
  const item = (key: string, number?: string): Deferred => ({
    key,
    lineage: [],
    values: {},
    ...(number ? { pull: originOf(number) } : {})
  })
  const event = { kind: 'event', event: 'ticket.moved' } as const
  const row = { deferred: [item('a', '2'), item('b', '3')] }
  expect(queued(row, event, [item('c', '2')])?.map(({ key }) => key)).toEqual(['b', 'c'])
  const many = Array.from({ length: 101 }, (_, index) => item('k' + index))
  expect(queued({}, event, many)).toBeUndefined()
  // Je Pull Request steht nur einer da: Offene zählen nicht, denn mehr als offen sind, können nicht warten (workflows/86).
  const pulls = Array.from({ length: 150 }, (_, index) => item('p' + index, String(index + 1)))
  expect(queued({ deferred: many.slice(1) }, event, pulls)).toHaveLength(250)
  const merged = pulls.map((one) => ({ ...one, pull: { ...one.pull!, mergedInto: pull(1).base } }))
  expect(queued({}, event, merged)).toBeUndefined()
  expect(queued({ deferred: many.slice(1) }, { kind: 'git' }, [item('neu')])?.map(({ key }) => key)).toEqual(['neu'])
})

it('lässt einen Pull Request mit einem neueren Ereignis seit dem ersten warten', () => {
  const event = { kind: 'event', event: 'ticket.moved' } as const
  const item = (key: string, at: number): Deferred => ({ key, lineage: [], values: {}, at, pull: origin })
  expect(queued({ deferred: [item('a', 1)] }, event, [item('b', 5)])).toEqual([item('b', 1)])
})

it('behält zugesagte Termine neben dem nächsten und setzt erst bei zu vielen aus', () => {
  const timed = { kind: 'schedule', minutes: 1, missed: 'bounded', limit: 100 } as const
  const promised = Array.from({ length: 100 }, (_, index): Deferred => ({
    key: 'p' + index,
    lineage: [],
    values: {},
    promised: true
  }))
  const next: Deferred = { key: 'neu', lineage: [], values: {} }
  expect(queued({ deferred: [...promised, { ...next, key: 'alt' }] }, timed, [next])).toEqual([...promised, next])
  const again = promised.map((item) => ({ ...item, key: item.key + 'x' }))
  expect(queued({ deferred: [...promised, next] }, timed, again)).toHaveLength(200)
  expect(queued({ deferred: [...promised, ...again] }, timed, [next])).toBeUndefined()
})

it('liest eine Aktivierung ohne `parallel` und die Felder aus workflows/86 mit den Vorgaben', async () => {
  const directory = mkdtempSync(join(tmpdir(), 'admission-'))
  onTestFinished(() => rmSync(directory, { recursive: true, force: true }))
  const context = harness(directory, { kind: 'event', event: 'ticket.moved' })
  ok(await context.activate())
  const [entry] = ok(context.fresh().triggers.status()).entries
  expect(entry).toMatchObject({ status: 'active', parallel: 1 })
  expect(entry).not.toHaveProperty('startsPerDay')
  expect(entry).not.toHaveProperty('existing')
})

it.each([
  [undefined, 19, 'start'],
  [undefined, 20, 'loop'],
  [3, 2, 'start'],
  [3, 3, 'loop'],
  [100, 60, 'start']
] as const)(
  'zählt mit der Tagesgrenze %s nach %i Starts an anderen Pull Requests: %s',
  (startsPerDay, count, expected) => {
    const own = definition({ kind: 'event', event: 'ticket.moved' })
    const runs = Array.from({ length: count }, (_, index) => ({
      definition: own,
      occurrence: { key: 'r' + index, lineage: [] },
      pull: originOf(String(index + 10)),
      checkpoints: [{ at: 0, state: { status: 'completed', pending: [] } }]
    })) as unknown as WorkflowRun[]
    const item: Deferred = { key: 'b', lineage: [], values: {}, pull: origin, closed: true }
    const row = { id: own.id, parallel: 5, startsPerDay } as Activation
    expect(
      admission({ row, item, runs, facts: undefined, environment, now: 1, idle: new Set(), definition: own })
    ).toBe(expected)
  }
)

it.each([
  ['wait', 'failed', 'running'],
  ['wait', 'rejected', 'waiting'],
  ['start', 'failed', 'failed'],
  ['start', 'cancelled', 'running']
] as const)('ergibt %s nach einem Lauf mit Stand %s, dessen anderer Zweig %s ist', (expected, status, other) => {
  const job = { ...shape, id: 'agent', kind: 'prompt' as const, settings: { rights: 'workspace', prompt: 'x' } }
  const own = definition({ kind: 'event', event: 'ticket.moved' }, undefined, job)
  const pending = [{ status: 'failed' }, { status: other }]
  const run = { definition: own, occurrence: { key: 'a', lineage: [] }, pull: origin }
  const runs = [{ ...run, checkpoints: [{ at: 0, state: { status, pending } }] }] as unknown as WorkflowRun[]
  const item: Deferred = { key: 'b', lineage: [], values: {}, pull: origin, closed: true }
  const row = { id: own.id, parallel: 5 } as Activation
  expect(admission({ row, item, runs, facts: undefined, environment, now: 1, idle: new Set(), definition: own })).toBe(
    expected
  )
})
