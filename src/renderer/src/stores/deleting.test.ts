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

describe('Ergebnis des Löschens (dateien/24)', () => {
  type Outcome = { path: string; result: string; reason?: string }
  /** Antwortet je Pfad mit dem Ergebnis aus `trash` bzw. `permanent`; sonst „gelöscht“. */
  function answers(trash: Record<string, string>, permanent: Record<string, string> = {}): void {
    api.explorer.delete.mockImplementation(({ paths, permanent: final }: { paths: string[]; permanent: boolean }) =>
      Promise.resolve(paths.map((path): Outcome => {
        const result = (final ? permanent : trash)[path] ?? 'deleted'
        return result === 'failed' || result === 'no-trash' ? { path, result, reason: `Grund ${path}` } : { path, result }
      })))
  }

  /** Wartet auf die zweite Rückfrage, die nach endgültigem Löschen. */
  async function permanentQuestion() {
    await vi.waitFor(() => expect(editing.asking?.choices[0]?.label).toBe('Endgültig löschen'))
    return editing.asking!
  }

  it('gibt Gelöschtes und schon Fortes zurück, meldet Gescheitertes und Abgelehntes und schließt die Ansicht', async () => {
    answers({ 'a.md': 'deleted', 'b.md': 'gone', 'c.md': 'failed', 'd.md': 'refused' })
    terminals.showFile('a.md')
    const run = deleting.remove(['a.md', 'b.md', 'c.md', 'd.md'])
    expect(deleting.current).toEqual({ targets: ['a.md', 'b.md', 'c.md', 'd.md'] })
    // Eine Rückfrage zur Zeit.
    expect(await deleting.remove(['e.md'])).toEqual([])
    ;(await question()).resolve('delete')
    expect(await run).toEqual(['a.md', 'b.md'])
    expect(deleting.current).toEqual({ targets: ['a.md', 'b.md', 'c.md', 'd.md'], deleted: ['a.md', 'b.md'] })
    expect(api.explorer.delete).toHaveBeenCalledTimes(1)
    expect(terminals.notice).toEqual({
      text: '2 Einträge ließen sich nicht löschen.',
      detail: 'c.md: Grund c.md\nd.md: liegt außerhalb des Ordners'
    })
    expect(terminals.previewPath).toBeUndefined()
  })

  it('fragt ohne Papierkorb eigens und löscht dann endgültig; Fehler dabei kommen zu den anderen', async () => {
    answers({ 'a.md': 'no-trash', 'b.md': 'no-trash', 'c.md': 'failed', 'd.md': 'deleted' }, { 'a.md': 'deleted', 'b.md': 'failed' })
    const run = deleting.remove(['a.md', 'b.md', 'c.md', 'd.md'])
    ;(await question()).resolve('delete')
    const ask = await permanentQuestion()
    expect(ask.message).toBe('Kein Papierkorb verfügbar für 2 Einträge. Endgültig löschen?')
    ask.resolve('delete')
    expect(await run).toEqual(['d.md', 'a.md'])
    expect(api.explorer.delete).toHaveBeenLastCalledWith({ paths: ['a.md', 'b.md'], permanent: true })
    expect(terminals.notice?.detail).toBe('c.md: Grund c.md\nb.md: Grund b.md')
  })

  it('löscht ohne Zustimmung zum endgültigen Löschen nur, was in den Papierkorb ging, und meldet nichts', async () => {
    answers({ 'a.md': 'no-trash', 'd.md': 'deleted' })
    const run = deleting.remove(['a.md', 'd.md'])
    ;(await question()).resolve('delete')
    ;(await permanentQuestion()).resolve('cancel')
    expect(await run).toEqual(['d.md'])
    expect(api.explorer.delete).toHaveBeenCalledTimes(1)
    expect(terminals.notice).toBeUndefined()
  })

  it('hält fest, was bis zu einem Fehler gelöscht war', async () => {
    answers({ 'a.md': 'no-trash', 'd.md': 'deleted' })
    api.explorer.delete.mockImplementationOnce(({ paths }: { paths: string[] }) =>
      Promise.resolve(paths.map((path) => (path === 'a.md' ? { path, result: 'no-trash', reason: 'x' } : { path, result: 'deleted' }))))
    api.explorer.delete.mockImplementationOnce(() => Promise.reject(new Error('weg')))
    const run = deleting.remove(['a.md', 'd.md'])
    ;(await question()).resolve('delete')
    ;(await permanentQuestion()).resolve('delete')
    await expect(run).rejects.toThrow('weg')
    expect(deleting.current).toEqual({ targets: ['a.md', 'd.md'], deleted: ['d.md'] })
  })
})
