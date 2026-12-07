import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { useDeletingStore } from './deleting'
import { useEditingStore } from './editing'
import { useTerminalsStore } from './terminals'

/** Die Brücke zum Hauptprozess, nur mit dem, was die Stores hier brauchen. */
const api = vi.hoisted(() => {
  const listen = () => vi.fn()
  return {
    host: { id: 'win32' as const },
    terminal: { showElsewhere: vi.fn(), onShow: listen(), onExit: vi.fn() },
    sessions: { showMenu: vi.fn(), onMenuChosen: listen(), onProgress: listen(), onStopQuestion: listen() },
    newSession: { start: vi.fn(), onRequested: listen(), onDialogRequested: listen() },
    search: { onRequested: listen() },
    explorer: {
      showMenu: vi.fn(),
      onInsertChosen: listen(),
      onBesideChosen: listen(),
      onDeleteChosen: listen(),
      delete: vi.fn()
    },
    app: { onLeaveRequested: vi.fn(), answerLeave: vi.fn(), focusWindow: vi.fn() },
    preview: { autoSave: vi.fn(() => Promise.resolve(false)), onAutoSaveChanged: listen() }
  }
})
vi.mock('../app/api', () => ({ api }))

let terminals: ReturnType<typeof useTerminalsStore>
let editing: ReturnType<typeof useEditingStore>
let deleting: ReturnType<typeof useDeletingStore>
beforeEach(() => {
  vi.clearAllMocks()
  setActivePinia(createPinia())
  terminals = useTerminalsStore()
  editing = useEditingStore()
  deleting = useDeletingStore()
  api.explorer.delete.mockImplementation(({ paths }: { paths: string[] }) =>
    Promise.resolve(paths.map((path) => ({ path, result: 'deleted' }))))
})

/** Wartet auf die Rückfrage und gibt sie zurück. */
async function question() {
  await vi.waitFor(() => expect(editing.asking).toBeDefined())
  return editing.asking!
}

describe('Löschen mit offener Canvas (dateien/24)', () => {
  it('nennt eine Canvas mit ungeschriebenen Änderungen als ungespeichert und fragt mit „Trotzdem löschen“', async () => {
    terminals.showFile('plan.canvas')
    terminals.registerLeaveGuard('primary', () => Promise.resolve(true), () => true)
    const run = deleting.remove(['plan.canvas'])
    const ask = await question()
    expect(ask.detail).toContain('Ungespeicherte Änderungen gehen verloren: plan.canvas')
    expect(ask.choices.map(({ label }) => label)).toEqual(['Trotzdem löschen', 'Abbrechen'])
    expect(ask.defaultId).toBe('cancel')
    ask.resolve('delete')
    expect(await run).toEqual(['plan.canvas'])
    // Die Ansicht schließt ohne die Rückfrage der Canvas.
    expect(terminals.previewPath).toBeUndefined()
  })

  it('eine Canvas ohne Ungeschriebenes ist nur offen', async () => {
    terminals.showFile('plan.canvas')
    terminals.registerLeaveGuard('primary', () => Promise.resolve(true), () => false)
    const run = deleting.remove(['plan.canvas'])
    const ask = await question()
    expect(ask.detail).toContain('Offen in Minimap')
    expect(ask.detail).not.toContain('Ungespeicherte')
    expect(ask.choices[0]!.label).toBe('Löschen')
    ask.resolve('cancel')
    expect(await run).toEqual([])
    expect(api.explorer.delete).not.toHaveBeenCalled()
    expect(terminals.previewPath).toBe('plan.canvas')
  })

  it('ein abgemeldeter Wächter meldet nichts Ungespeichertes mehr', () => {
    const guard = () => Promise.resolve(true)
    terminals.registerLeaveGuard('primary', guard, () => true)
    expect(terminals.hasGuardedUnsaved('primary')).toBe(true)
    terminals.unregisterLeaveGuard('primary', guard)
    expect(terminals.hasGuardedUnsaved('primary')).toBe(false)
  })
})
