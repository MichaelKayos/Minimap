import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { effectScope } from 'vue'
import { fakeApi } from '../../../api-module'
import type { FakeApi } from '../../../fake-api'
import { contract } from '@src/shared/contract'
import type { DeleteOutcome } from '@src/shared/explorer-delete'
import { useDeletingStore } from '@src/renderer/src/stores/deleting'
import { useEditingStore } from '@src/renderer/src/stores/editing'
import { useLeaveGuardsStore } from '@src/renderer/src/stores/leave-guards'
import { useViewStore } from '@src/renderer/src/stores/view'
import { useViewOpenStore } from '@src/renderer/src/stores/view-open'
import { useNoticesStore } from '@src/renderer/src/stores/notices'

/** Die Fake-API dieses Tests (`tests/unit/setup-dom.ts` legt je Test eine frische an). */
let api: FakeApi
beforeEach(() => {
  api = fakeApi()
})

let guards: ReturnType<typeof useLeaveGuardsStore>
let mainView: ReturnType<typeof useViewStore>
let notices: ReturnType<typeof useNoticesStore>
let editing: ReturnType<typeof useEditingStore>
let deleting: ReturnType<typeof useDeletingStore>
beforeEach(() => {
  vi.clearAllMocks()
  setActivePinia(createPinia())
  guards = useLeaveGuardsStore()
  mainView = useViewStore()
  notices = useNoticesStore()
  editing = useEditingStore()
  deleting = useDeletingStore()
  api.answer(contract.explorer.delete, ({ paths }) => paths.map((path) => ({ path, result: 'deleted' as const })))
})

/** Wartet auf die Rückfrage und gibt sie zurück. */
async function question() {
  await vi.waitFor(() => expect(editing.asking).toBeDefined())
  return editing.asking!
}

describe('„Löschen …“ aus dem Menü des Hauptprozesses (architecture/100)', () => {
  it('hört zu, solange der Scope des Besitzers folgt', () => {
    const owner = effectScope()
    owner.run(() => deleting.follow())
    expect(api.listeners('explorer.deleteChosen')).toBe(1)
    owner.stop()
    expect(api.listeners('explorer.deleteChosen')).toBe(0)
  })
})

describe('Anzeige beim Löschen', () => {
  it('nennt die Ziele erst nach der Rückfrage, solange der Papierkorb arbeitet, und danach nicht mehr', async () => {
    let finish: (outcomes: DeleteOutcome[]) => void = () => {}
    api.answer(contract.explorer.delete, () => new Promise<DeleteOutcome[]>((resolve) => (finish = resolve)))
    const run = deleting.remove(['docs'])
    const ask = await question()
    expect(deleting.inProgress).toEqual([])
    ask.resolve('delete')
    await vi.waitFor(() => expect(deleting.inProgress).toEqual(['docs']))
    finish([{ path: 'docs', result: 'deleted' }])
    expect(await run).toEqual(['docs'])
    expect(deleting.inProgress).toEqual([])
  })
})

describe('Löschen mit offener Canvas (dateien/24)', () => {
  it('nennt eine Canvas mit ungeschriebenen Änderungen als ungespeichert und fragt mit „Trotzdem löschen“', async () => {
    await useViewOpenStore().showFile('plan.canvas')
    guards.registerLeaveGuard(
      'p1',
      () => Promise.resolve(true),
      () => true
    )
    const run = deleting.remove(['plan.canvas'])
    const ask = await question()
    expect(ask.detail).toContain('Ungespeicherte Änderungen gehen verloren: plan.canvas')
    expect(ask.choices.map(({ label }) => label)).toEqual(['Trotzdem löschen', 'Abbrechen'])
    expect(ask.defaultId).toBe('cancel')
    ask.resolve('delete')
    expect(await run).toEqual(['plan.canvas'])
    // Die Ansicht schließt ohne die Rückfrage der Canvas.
    expect(mainView.activeFile).toBeUndefined()
  })

  it('eine Canvas ohne Ungeschriebenes ist nur offen', async () => {
    await useViewOpenStore().showFile('plan.canvas')
    guards.registerLeaveGuard(
      'p1',
      () => Promise.resolve(true),
      () => false
    )
    const run = deleting.remove(['plan.canvas'])
    const ask = await question()
    expect(ask.detail).toContain('Offen in Minimap')
    expect(ask.detail).not.toContain('Ungespeicherte')
    expect(ask.choices[0]!.label).toBe('Löschen')
    ask.resolve('cancel')
    expect(await run).toEqual([])
    expect(api.explorer.delete).not.toHaveBeenCalled()
    expect(mainView.activeFile).toBe('plan.canvas')
  })

  it('ein abgemeldeter Wächter meldet nichts Ungespeichertes mehr', () => {
    const guard = () => Promise.resolve(true)
    guards.registerLeaveGuard('p1', guard, () => true)
    expect(guards.hasGuardedUnsaved('p1')).toBe(true)
    guards.unregisterLeaveGuard('p1', guard)
    expect(guards.hasGuardedUnsaved('p1')).toBe(false)
  })
})

describe('Löschen von Ordnern ohne Papierkorb und der Ordner .minimap (dateien/24)', () => {
  /** Das Ergebnis des Hauptprozesses je Pfad, solange es nicht „deleted“ ist. */
  function outcomes(result: (path: string, permanent: boolean) => string, reason = 'denied'): void {
    // Über den Vertrag: Ein Ergebnis, das nicht zum Schema passt, lehnt die Anfrage ab (testing/29).
    api.answer(contract.explorer.delete, ({ paths, permanent }) =>
      paths.map((path) => ({ path, result: result(path, permanent), reason }) as DeleteOutcome)
    )
  }

  it('ein Ordner mit offener Datei: eine Rückfrage, die sie nennt; danach ist die Ansicht zu', async () => {
    await useViewOpenStore().showFile('loesch-ordner/datei.txt')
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
    expect(mainView.activeFile).toBeUndefined()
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
    expect(notices.notice).toEqual({
      text: 'Ein Eintrag ließ sich nicht löschen.',
      detail: '.minimap: Dafür fehlen die Rechte.'
    })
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

describe('Ergebnis des Löschens (dateien/24)', () => {
  /** Antwortet je Pfad mit dem Ergebnis aus `trash` bzw. `permanent`; sonst „gelöscht“. */
  function answers(trash: Record<string, string>, permanent: Record<string, string> = {}): void {
    api.answer(contract.explorer.delete, ({ paths, permanent: final }) =>
      paths.map((path) => {
        const result = (final ? permanent : trash)[path] ?? 'deleted'
        if (result !== 'failed') return { path, result } as DeleteOutcome
        // Der Grund des Ports als Daten (reliability/09); bei c.md blieb die Probe liegen.
        return path === 'c.md'
          ? { path, result, reason: 'locked', leftAs: '.c.md.probe' }
          : { path, result, reason: 'locked' }
      })
    )
  }

  /** Wartet auf die zweite Rückfrage, die nach endgültigem Löschen. */
  async function permanentQuestion() {
    await vi.waitFor(() => expect(editing.asking?.choices[0]?.label).toBe('Endgültig löschen'))
    return editing.asking!
  }

  it('gibt Gelöschtes und schon Fortes zurück, meldet Gescheitertes und Abgelehntes und schließt die Ansicht', async () => {
    answers({ 'a.md': 'deleted', 'b.md': 'gone', 'c.md': 'failed', 'd.md': 'refused' })
    await useViewOpenStore().showFile('a.md')
    const run = deleting.remove(['a.md', 'b.md', 'c.md', 'd.md'])
    expect(deleting.current).toEqual({ targets: ['a.md', 'b.md', 'c.md', 'd.md'] })
    // Eine Rückfrage zur Zeit.
    expect(await deleting.remove(['e.md'])).toEqual([])
    ;(await question()).resolve('delete')
    expect(await run).toEqual(['a.md', 'b.md'])
    expect(deleting.current).toEqual({ targets: ['a.md', 'b.md', 'c.md', 'd.md'], deleted: ['a.md', 'b.md'] })
    expect(api.explorer.delete).toHaveBeenCalledTimes(1)
    expect(notices.notice).toEqual({
      text: '2 Einträge ließen sich nicht löschen.',
      detail:
        'c.md: Ein anderes Programm hält die Datei. Er liegt jetzt unter dem Namen „.c.md.probe“.\nd.md: liegt außerhalb des Ordners'
    })
    expect(mainView.activeFile).toBeUndefined()
  })

  it('fragt ohne Papierkorb eigens und löscht dann endgültig; Fehler dabei kommen zu den anderen', async () => {
    answers(
      { 'a.md': 'no-trash', 'b.md': 'no-trash', 'c.md': 'failed', 'd.md': 'deleted' },
      { 'a.md': 'deleted', 'b.md': 'failed' }
    )
    const run = deleting.remove(['a.md', 'b.md', 'c.md', 'd.md'])
    ;(await question()).resolve('delete')
    const ask = await permanentQuestion()
    expect(ask.message).toBe('Kein Papierkorb verfügbar für 2 Einträge. Endgültig löschen?')
    ask.resolve('delete')
    expect(await run).toEqual(['d.md', 'a.md'])
    expect(api.explorer.delete).toHaveBeenLastCalledWith({ paths: ['a.md', 'b.md'], permanent: true })
    expect(notices.notice?.detail).toBe(
      'c.md: Ein anderes Programm hält die Datei. Er liegt jetzt unter dem Namen „.c.md.probe“.\nb.md: Ein anderes Programm hält die Datei.'
    )
  })

  it('löscht ohne Zustimmung zum endgültigen Löschen nur, was in den Papierkorb ging, und meldet nichts', async () => {
    answers({ 'a.md': 'no-trash', 'd.md': 'deleted' })
    const run = deleting.remove(['a.md', 'd.md'])
    ;(await question()).resolve('delete')
    ;(await permanentQuestion()).resolve('cancel')
    expect(await run).toEqual(['d.md'])
    expect(api.explorer.delete).toHaveBeenCalledTimes(1)
    expect(notices.notice).toBeUndefined()
  })

  it('hält fest, was bis zu einem Fehler gelöscht war', async () => {
    answers({ 'a.md': 'no-trash', 'd.md': 'deleted' })
    api.explorer.delete.mockImplementationOnce(({ paths }: { paths: string[] }) =>
      Promise.resolve(
        paths.map((path) => (path === 'a.md' ? { path, result: 'no-trash' } : { path, result: 'deleted' }))
      )
    )
    api.explorer.delete.mockImplementationOnce(() => Promise.reject(new Error('weg')))
    const run = deleting.remove(['a.md', 'd.md'])
    ;(await question()).resolve('delete')
    ;(await permanentQuestion()).resolve('delete')
    await expect(run).rejects.toThrow('weg')
    expect(deleting.current).toEqual({ targets: ['a.md', 'd.md'], deleted: ['d.md'] })
  })
})
