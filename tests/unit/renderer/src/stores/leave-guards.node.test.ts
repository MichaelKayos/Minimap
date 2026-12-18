import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { EditGuard } from '@src/renderer/src/explorer/edit-guard'
import { fakeApi } from '../../../api-module'
import { useEditingStore } from '@src/renderer/src/stores/editing'
import { useLeaveGuardsStore } from '@src/renderer/src/stores/leave-guards'

let guards: ReturnType<typeof useLeaveGuardsStore>
let editing: ReturnType<typeof useEditingStore>
beforeEach(() => {
  setActivePinia(createPinia())
  editing = useEditingStore()
  guards = useLeaveGuardsStore()
})

function file(name: string, dirty: boolean): EditGuard {
  return {
    path: name,
    name,
    isDirty: () => dirty,
    canAutoSave: () => false,
    snapshot: () => undefined,
    save: vi.fn(() => Promise.resolve(true)),
    autoSave: vi.fn(() => Promise.resolve(true))
  } as never
}

describe('Wächter der Felder (user-interface/02)', () => {
  it('eine Ansicht mit Wächter, die nichts über Ungespeichertes sagt, gilt als ungespeichert', () => {
    guards.registerLeaveGuard('p1', () => Promise.resolve(true))
    expect(guards.hasUnsaved(['p1'])).toBe(true)
    expect(guards.hasGuardedUnsaved('p1')).toBe(false)
  })

  it('nennt Ungespeichertes aus der Prüfung des Wächters, ohne zu fragen', () => {
    const guard = vi.fn(() => Promise.resolve(true))
    guards.registerLeaveGuard('p1', guard, () => false)
    expect(guards.hasUnsaved(['p1'])).toBe(false)
    guards.registerLeaveGuard('p1', guard, () => true)
    expect(guards.hasUnsaved(['p1'])).toBe(true)
    expect(guards.hasGuardedUnsaved('p1')).toBe(true)
    expect(guard).not.toHaveBeenCalled()
  })

  it('zählt auch eine Datei mit Änderungen, ohne Felder nichts', () => {
    editing.register('p2', file('a.txt', true))
    expect(guards.hasUnsaved(['p1'])).toBe(false)
    expect(guards.hasUnsaved(['p1', 'p2'])).toBe(true)
    expect(guards.hasUnsaved([])).toBe(false)
  })

  it('melden ersetzt die Prüfung; ein fremder Wächter meldet nicht ab', () => {
    const first = vi.fn(() => Promise.resolve(true))
    const second = vi.fn(() => Promise.resolve(true))
    guards.registerLeaveGuard('p1', first, () => true)
    guards.registerLeaveGuard('p1', second)
    expect(guards.hasGuardedUnsaved('p1')).toBe(false)
    guards.unregisterLeaveGuard('p1', first)
    expect(guards.hasUnsaved(['p1'])).toBe(true)
    guards.unregisterLeaveGuard('p1', second)
    expect(guards.hasUnsaved(['p1'])).toBe(false)
  })

  it('confirm fragt erst die Wächter im Umfang, dann die Dateien', async () => {
    const order: string[] = []
    guards.registerLeaveGuard('p1', async () => (order.push('p1'), true))
    guards.registerLeaveGuard('p2', async () => (order.push('p2'), true))
    editing.register('p1', file('a.txt', false))
    expect(await guards.confirm(['p2'])).toBe(true)
    expect(order).toEqual(['p2'])
    expect(await guards.confirm('all')).toBe(true)
    expect(order).toEqual(['p2', 'p1', 'p2'])
  })

  it('ein Nein eines Wächters bricht ab, ohne die Dateien zu fragen', async () => {
    guards.registerLeaveGuard('p1', () => Promise.resolve(false))
    editing.register('p2', file('a.txt', true))
    expect(await guards.confirm('all')).toBe(false)
    expect(editing.asking).toBeUndefined()
  })

  it('nach den Wächtern fragt confirm die Dateien mit Änderungen; „Abbrechen“ bricht ab', async () => {
    editing.register('p1', file('a.txt', true))
    const result = guards.confirm(['p1'])
    await vi.waitFor(() => expect(editing.asking).toBeDefined())
    editing.asking!.resolve('cancel')
    expect(await result).toBe(false)
  })

  it('Fenster schließen und App beenden fragen auch die Wächter', async () => {
    const api = fakeApi()
    api.app.answerLeave.mockImplementation(() => undefined as never)
    guards.registerLeaveGuard('p1', () => Promise.resolve(false))
    editing.follow()
    api.app.onLeaveRequested.mock.calls[0]![0](1)
    await vi.waitFor(() => expect(api.app.answerLeave).toHaveBeenCalledWith({ requestId: 1, allowed: false }))
  })
})
