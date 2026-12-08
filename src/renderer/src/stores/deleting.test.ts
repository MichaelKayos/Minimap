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

describe('Löschen von Ordnern ohne Papierkorb und der Ordner .minimap (dateien/24)', () => {
  /** Das Ergebnis des Hauptprozesses je Pfad, solange es nicht „deleted“ ist. */
  function outcomes(result: (path: string, permanent: boolean) => string, reason = 'EACCES: permission denied'): void {
    api.explorer.delete.mockImplementation(({ paths, permanent }: { paths: string[]; permanent: boolean }) =>
      Promise.resolve(paths.map((path) => ({ path, result: result(path, permanent), reason }))))
  }

  it('ein Ordner mit offener Datei: eine Rückfrage, die sie nennt; danach ist die Ansicht zu', async () => {
    terminals.showFile('loesch-ordner/datei.txt')
    const run = deleting.remove(['loesch-ordner'])
    const ask = await question()
    expect(ask.message).toBe('„loesch-ordner“ in den Papierkorb verschieben?')
    expect(ask.detail).toContain('Offen in Minimap, die Ansicht schließt sich: loesch-ordner/datei.txt')
    expect(ask.detail).toContain('Aus dem Papierkorb lässt sich alles wiederherstellen.')
    expect(ask.choices.map(({ label }) => label)).toEqual(['Löschen', 'Abbrechen'])
    expect(ask.warning).toBeUndefined()
    ask.resolve('delete')
    expect(await run).toEqual(['loesch-ordner'])
    expect(api.explorer.delete).toHaveBeenCalledTimes(1)
    expect(terminals.previewPath).toBeUndefined()
  })

  it('ohne Papierkorb folgt eine eigene Frage mit „Abbrechen“ vorgewählt; ohne Ja bleibt die Datei', async () => {
    outcomes(() => 'no-trash')
    const run = deleting.remove(['ohne-papierkorb.txt'])
    ;(await question()).resolve('delete')
    const second = await vi.waitFor(() => {
      expect(editing.asking?.message).toBe('Kein Papierkorb verfügbar. Endgültig löschen?')
      return editing.asking!
    })
    expect(second.choices.map(({ label }) => label)).toEqual(['Endgültig löschen', 'Abbrechen'])
    expect(second.defaultId).toBe('cancel')
    expect(second.cancelId).toBe('cancel')
    second.resolve('cancel')
    expect(await run).toEqual([])
    expect(api.explorer.delete).toHaveBeenCalledTimes(1)
  })

  it('mit „Endgültig löschen“ löscht sie, und der Eintrag zählt als gelöscht', async () => {
    outcomes((_, permanent) => (permanent ? 'deleted' : 'no-trash'))
    const run = deleting.remove(['ohne-papierkorb.txt'])
    ;(await question()).resolve('delete')
    await vi.waitFor(() => expect(editing.asking?.message).toContain('Endgültig löschen?'))
    editing.asking!.resolve('delete')
    expect(await run).toEqual(['ohne-papierkorb.txt'])
    expect(api.explorer.delete.mock.calls.map(([call]) => call.permanent)).toEqual([false, true])
    expect(api.explorer.delete.mock.calls[1]![0].paths).toEqual(['ohne-papierkorb.txt'])
  })

  it('.minimap an der Wurzel hat eine eigene Warnung und „Abbrechen“ vorgewählt', async () => {
    outcomes(() => 'failed')
    const run = deleting.remove(['.minimap'])
    const ask = await question()
    expect(ask.warning).toContain('„.minimap“')
    expect(ask.defaultId).toBe('cancel')
    ask.resolve('delete')
    // Schlägt es fehl, nennt ein Hinweis den Eintrag und den Grund; nichts wird endgültig gelöscht.
    expect(await run).toEqual([])
    expect(terminals.notice).toEqual({ text: 'Ein Eintrag ließ sich nicht löschen.', detail: '.minimap: EACCES: permission denied' })
    expect(api.explorer.delete).toHaveBeenCalledTimes(1)
  })

  it('.git warnt mit eigenem Text, ein gleichnamiger Ordner tiefer im Baum nicht', async () => {
    const run = deleting.remove(['.git'])
    const ask = await question()
    expect(ask.warning).toContain('„.git“')
    expect(ask.warning).not.toContain('.minimap')
    ask.resolve('cancel')
    await run
    const deeper = deleting.remove(['src/.git'])
    const other = await question()
    expect(other.warning).toBeUndefined()
    other.resolve('cancel')
    await deeper
  })
})
