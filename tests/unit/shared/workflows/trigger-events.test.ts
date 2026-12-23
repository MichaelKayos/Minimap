import { absolutePath } from '@src/shared/brands'
import * as v from 'valibot'
import { describe, expect, it } from 'vitest'
import { readBpmn } from '@src/shared/workflows/bpmn'
import type { WorkflowDefinition } from '@src/shared/workflows/model'
import { observedWaitSchema, triggerOf, triggerSchema } from '@src/shared/workflows/triggers'
import { unwatchedPath, wakes, wakesOf } from '@src/shared/workflows/trigger-events'
import { validateWorkflow } from '@src/shared/workflows/validation'

const fixtures = import.meta.glob<string>('../../../../fixtures/workflows/triggers/*.bpmn', {
  query: '?raw',
  import: 'default',
  eager: true
})
function fixture(name: string): WorkflowDefinition {
  const read = readBpmn(fixtures[`../../../../fixtures/workflows/triggers/${name}.bpmn`] ?? '')
  if ('reason' in read) throw new Error(read.reason)
  return read.definition
}
const env = '/a'
const event = (name: string, payload: Record<string, string>) => ({ name, payload })

describe('Gespeicherte Kurzformen werden auf Ereignisse abgebildet (architecture/129)', () => {
  const expected: Record<string, Array<{ name: string; where: Record<string, string> }>> = {
    file: [
      { name: 'files.changed', where: { environment: env, folder: 'docs' } },
      { name: 'files.changed', where: { environment: env, folder: '' } }
    ],
    feature: [
      { name: 'files.changed', where: { environment: env, folder: '.scratch/board' } },
      { name: 'files.changed', where: { environment: env, folder: '' } }
    ],
    ticket: ['ticket.created', 'ticket.moved', 'ticket.changed'].map((name) => ({
      name,
      where: { environment: env, ticket: '.scratch/board/issues/01-start.md' }
    })),
    git: ['git.head-moved', 'git.branch-changed'].map((name) => ({ name, where: { environment: env, checkout: '' } })),
    completion: [{ name: 'workflow.run-ended', where: { environment: env, outcome: 'completed' } }]
  }
  it.each(Object.keys(expected))('liest die Fixture %s, prüft sie gültig und bildet Start und Warten ab', (kind) => {
    const definition = fixture(kind)
    expect(validateWorkflow(definition).findings).toEqual([])
    const trigger = triggerOf(definition)
    if (!trigger) throw new Error('Auslöser fehlt')
    expect(trigger.kind).toBe(kind)
    expect(wakesOf(trigger, env)).toEqual(expected[kind])
    const wait = v.parse(observedWaitSchema, definition.nodes.find((node) => node.id === 'Wait')?.settings?.['wait'])
    expect(wakesOf(wait, env)).toEqual(kind === 'completion' ? [] : expected[kind])
  })

  it('weckt eine Datei auch bei folder "" (alles neu lesen), nicht aus einer anderen Umgebung', () => {
    const list = wakesOf({ kind: 'file', path: 'docs/a.md' }, env)
    expect(wakes(event('files.changed', { environment: env, folder: 'docs' }), list)).toBe(true)
    expect(wakes(event('files.changed', { environment: env, folder: '' }), list)).toBe(true)
    expect(wakes(event('files.changed', { environment: env, folder: 'src' }), list)).toBe(false)
    expect(wakes(event('files.changed', { environment: '/b', folder: 'docs' }), list)).toBe(false)
    expect(wakesOf({ kind: 'file', path: 'README.md' }, env)).toEqual([
      { name: 'files.changed', where: { environment: env, folder: '' } }
    ])
  })
})

describe('Auslöser kind: event', () => {
  it('nimmt Ereignisse des Kerns, der Kern-Erweiterungen und ext.<id>.* mit passendem where', () => {
    for (const trigger of [
      { kind: 'event', event: 'ticket.moved', where: { to: 'done', ticket: { prefix: '.scratch/' } } },
      { kind: 'event', event: 'git.head-moved' },
      { kind: 'event', event: 'ext.acme.build-finished', where: { result: 'green' } }
    ])
      expect(v.is(triggerSchema, trigger)).toBe(true)
    for (const trigger of [
      { kind: 'event', event: 'unknown.thing' },
      { kind: 'event', event: 'ticket.moved', where: { column: 'done' } },
      { kind: 'event', event: 'workflow.run-ended', where: { outcome: 'great' } },
      { kind: 'event', event: 'workflow.run-ended', where: { outcome: { prefix: 'c' } } }
    ])
      expect(v.is(triggerSchema, trigger)).toBe(false)
  })

  it('lässt einen expliziten Filter die Projektgrenze nicht erweitern', () => {
    const trigger = { kind: 'event', event: 'workflow.run-ended' } as const
    expect(wakesOf({ ...trigger, where: { environment: '/b' } }, env)).toEqual([])
    expect(wakesOf({ ...trigger, where: { environment: { prefix: '/' } } }, env)).toEqual([
      { name: trigger.event, where: { environment: env } }
    ])
  })

  it('bindet eigene Ereignisse an die geprüfte Herkunft, unabhängig von gleichnamigen Nutzdaten', () => {
    const trigger = { kind: 'event', event: 'ext.acme.done' } as const
    const signal = { name: trigger.event, payload: { environment: '/b' } }
    const scoped = { ...signal, origin: { version: 1 as const, environment: absolutePath('/a') } }
    const global = { ...signal, origin: { version: 1 as const, environment: null } }
    expect(wakes(signal, wakesOf(trigger, '/a'))).toBe(false)
    expect(wakes(scoped, wakesOf(trigger, '/a'))).toBe(true)
    expect(wakes(scoped, wakesOf(trigger, '/b'))).toBe(false)
    expect(wakes(global, wakesOf(trigger, '/b'))).toBe(true)
    expect(wakes(global, wakesOf({ ...trigger, where: { environment: '/a' } }, '/b'))).toBe(false)
  })

  it('setzt die eigene Umgebung dazu, wenn die Nutzlast sie trägt', () => {
    expect(wakesOf({ kind: 'event', event: 'ticket.moved', where: { to: 'done' } }, env)).toEqual([
      { name: 'ticket.moved', where: { to: 'done', environment: env } }
    ])
    expect(wakesOf({ kind: 'event', event: 'workflow.run-ended' }, env)).toEqual([
      { name: 'workflow.run-ended', where: { environment: env } }
    ])
    expect(wakesOf({ kind: 'event', event: 'ext.acme.done' }, env)).toEqual([
      { name: 'ext.acme.done', where: {}, project: env }
    ])
  })
})

describe('Pfade außerhalb des Wächters der Umgebung', () => {
  it.each(['.minimap/notes.md', 'node_modules/x/a.js', '.claude/settings.json', 'a/.git/HEAD', 'a/b/c/d/e/f/g/h/i.md'])(
    'weist %s mit unwatchedPath ab',
    (path) => {
      expect(unwatchedPath({ kind: 'file', path })).toBe(true)
      const definition = fixture('file')
      const start = definition.nodes.find((node) => node.kind === 'start')
      if (!start) throw new Error('Start fehlt')
      start.settings = { trigger: { kind: 'file', path } }
      const result = validateWorkflow(definition)
      expect(result.findings).toContainEqual(expect.objectContaining({ elementId: 'Start', code: 'unwatchedPath' }))
      expect(result.canPublish).toBe(false)
    }
  )
  it('lässt sichtbare Pfade zu', () => {
    expect(unwatchedPath({ kind: 'file', path: 'a/b/c/d/e/f/g/h.md' })).toBe(false)
    expect(unwatchedPath({ kind: 'feature', path: '.scratch/x/spec.md' })).toBe(false)
  })
})
