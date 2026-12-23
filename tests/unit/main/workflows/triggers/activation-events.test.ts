import { jsonWorkflows } from '@src/main/adapters/app-data/workflow-profile'
import { describe, expect, it } from 'vitest'
import { createActivations, type Activation } from '@src/main/workflows/triggers/storage'
import { absolutePath } from '@src/shared/brands'
import { memoryAppData } from '@tests/fakes/app-data'
import { expectEvent, recordingEvents } from '@tests/fakes/event-sink'

const environment = absolutePath('/a')

function row(actor: string, id = 'nightly'): Activation {
  return {
    id,
    version: '1',
    file: id + '.bpmn',
    actor,
    environment,
    keys: [],
    trigger: { kind: 'schedule', minutes: 60, limit: 1, missed: 'skip' },
    nonce: crypto.randomUUID(),
    stamp: '',
    completed: [],
    next: 0,
    missed: 0,
    status: 'active'
  }
}

describe('workflow.activation-changed aus der Ablage der Aktivierungen', () => {
  it('meldet Aktivieren, Aussetzen, Nachholen und Abschalten je Wechsel des Zustands einmal', () => {
    const events = recordingEvents()
    const store = createActivations(jsonWorkflows(memoryAppData().appData), environment, events)
    const actor = store.identify()?.actor ?? ''
    expect(events.names()).toEqual([])
    expect(store.register(row(actor), [])).toBe(true)
    expectEvent(events, 'workflow.activation-changed', { environment: '/a', workflow: 'nightly', state: 'active' })
    const current = store.read()?.entries[0]
    if (!current) throw new Error('Aktivierung fehlt')
    // Ein neuer Stempel ändert den Zustand nicht.
    const stamped = store.replace(current, { stamp: 'x' })
    if (!stamped) throw new Error('nicht geschrieben')
    expect(events.names()).toHaveLength(1)
    const waiting = store.replace(stamped, { status: 'waiting' })
    if (!waiting) throw new Error('nicht geschrieben')
    expectEvent(events, 'workflow.activation-changed', { state: 'paused' })
    expect(store.replace(waiting, { status: 'paused' })).toBeDefined()
    expect(events.names()).toHaveLength(2)
    expect(store.remove('nightly.bpmn')).toBe(true)
    expectEvent(events, 'workflow.activation-changed', { workflow: 'nightly', state: 'off' })
    expect(store.remove('nightly.bpmn')).toBe(true)
    expect(events.names()).toHaveLength(3)
  })
})
