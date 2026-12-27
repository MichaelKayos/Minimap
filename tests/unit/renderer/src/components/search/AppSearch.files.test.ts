import { flushPromises } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { describe, expect, it, vi } from 'vitest'
import { absolutePath } from '@src/shared/brands'
import { FakeSearchWorker } from '@tests/unit/fake-search-worker'
import { fakeApi } from '@tests/unit/api-module'
import { mountWithApp } from '@tests/unit/mount'
import AppSearch from '@src/renderer/src/components/search/AppSearch.vue'
import type { SearchTarget } from '@src/renderer/src/stores/dialogs'
import { recentOpensFollower } from '@src/renderer/src/composables/use-recent-opens'
import { useDialogsStore } from '@src/renderer/src/stores/dialogs'
import { useEnvironmentStore } from '@src/renderer/src/stores/environment'
import { useExplorerStore } from '@src/renderer/src/stores/explorer'
import { useViewStore } from '@src/renderer/src/stores/view'
import { useViewPanesStore } from '@src/renderer/src/stores/view-panes'
import { useViewOpenStore } from '@src/renderer/src/stores/view-open'
import type { FileHit } from '@src/renderer/src/search/file-index'
import type { SearchTab } from '@src/renderer/src/search/app-search'

const hit = (path: string): FileHit => ({ path, name: path.split('/').at(-1)! })

/** Die Suche in „Minimap“, mit dem Reiter „Dateien“ wie über Mod+P. */
function mountSearch({ tab = 'files' as SearchTab, target = undefined as SearchTarget | undefined } = {}) {
  const pinia = createPinia()
  setActivePinia(pinia)
  useEnvironmentStore().environment = { name: 'Minimap', path: absolutePath('/repo') }
  const dialogs = useDialogsStore()
  dialogs.openAppSearch(tab, target)
  const mainView = useViewStore()
  const mainViewOpen = useViewOpenStore()
  const mainViewPanes = useViewPanesStore()
  const showFile = vi.spyOn(mainViewOpen, 'showFile').mockResolvedValue(true)
  const showFileBeside = vi.spyOn(mainViewOpen, 'showFileBeside').mockReturnValue()
  const fillPane = vi.spyOn(mainViewPanes, 'fillPane').mockResolvedValue(true)
  const reveal = vi.spyOn(useExplorerStore(), 'reveal').mockReturnValue()
  const mounted = mountWithApp(AppSearch, { attach: true, pinia, props: { tab }, api: fakeApi() })
  const worker = FakeSearchWorker.all.at(-1)!
  const field = mounted.wrapper.get('input').element as HTMLInputElement
  return { ...mounted, dialogs, mainView, worker, field, showFile, showFileBeside, fillPane, reveal }
}

type Mounted = ReturnType<typeof mountSearch>
const optionNames = ({ wrapper }: Mounted) => wrapper.findAll('[role="option"] .name').map((name) => name.text())

function press(target: Element, key: string, init: KeyboardEventInit = {}): void {
  target.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true, ...init }))
}

/** Tippt und lässt den Index mit `hits` antworten, alle Dateien gelesen. */
async function search(mounted: Mounted, input: string, hits: FileHit[]): Promise<void> {
  await mounted.wrapper.get('input').setValue(input)
  mounted.worker.reply({ input, hits })
  await flushPromises()
}

describe('Dateien in der Suche (suche/04)', () => {
  it('liest beim Öffnen die Dateien der Umgebung und hört nur auf die eigene Liste', async () => {
    const mounted = mountSearch()
    expect(mounted.api.search.start).toHaveBeenCalledOnce()
    const searchId = mounted.api.search.start.mock.calls[0]![0]
    mounted.api.emit('search.files', {
      searchId: searchId + 1,
      files: ['alt.md'],
      done: true,
      truncated: false,
      unreadable: 0
    })
    mounted.api.emit('search.files', { searchId, files: ['a.md'], done: true, truncated: false, unreadable: 0 })
    expect(mounted.worker.posted).toContainEqual({
      kind: 'files',
      searchId,
      files: ['a.md'],
      done: true,
      truncated: false,
      unreadable: 0
    })
    expect(mounted.worker.posted.some((request) => request.kind === 'files' && request.files.includes('alt.md'))).toBe(
      false
    )
    // Ohne Eingabe zeigt der Reiter nur, was zuletzt verwendet wurde: Er fragt den Index nicht (Klickdummy).
    expect(mounted.worker.posted.some(({ kind }) => kind === 'query')).toBe(false)
    mounted.wrapper.unmount()
    expect(mounted.api.search.stop).toHaveBeenCalledOnce()
    expect(mounted.worker.terminated).toBe(true)
  })

  it('zeigt die Treffer des Index in seiner Folge, mit Ordner als Kontext', async () => {
    const mounted = mountSearch()
    await search(mounted, 'app', [hit('src/App.vue'), hit('node_modules/x/app.js')])
    expect(mounted.worker.posted.at(-1)).toEqual({ kind: 'query', input: 'app' })
    expect(optionNames(mounted)).toEqual(['App.vue', 'app.js'])
    expect(mounted.wrapper.findAll('[role="option"] .context').map((context) => context.text())).toEqual([
      'src',
      'node_modules/x'
    ])
    expect(mounted.wrapper.get('[role="option"] mark').text()).toBe('App')
    mounted.wrapper.unmount()
  })

  it('Enter öffnet die Vorschau und zeigt die Datei im Baum', async () => {
    const mounted = mountSearch()
    await search(mounted, 'plan', [hit('docs/plan.md')])
    press(mounted.field, 'Enter')
    await flushPromises()
    expect(mounted.dialogs.open).toBeUndefined()
    expect(mounted.showFile).toHaveBeenCalledExactlyOnceWith('docs/plan.md', undefined)
    expect(mounted.reveal).toHaveBeenCalledWith('docs/plan.md')
    mounted.wrapper.unmount()
  })

  it('Strg+Enter öffnet die Datei daneben', async () => {
    const mounted = mountSearch()
    await search(mounted, 'plan', [hit('docs/plan.md')])
    press(mounted.field, 'Enter', { ctrlKey: true })
    await flushPromises()
    expect(mounted.showFileBeside).toHaveBeenCalledExactlyOnceWith('docs/plan.md', 'right')
    expect(mounted.showFile).not.toHaveBeenCalled()
    mounted.wrapper.unmount()
  })

  it('Enter vor den Treffern wartet auf sie; findet der Index nichts, verfällt es', async () => {
    const mounted = mountSearch()
    await mounted.wrapper.get('input').setValue('plan')
    press(mounted.field, 'Enter')
    await flushPromises()
    expect(mounted.dialogs.open?.kind).toBe('app-search')
    mounted.worker.reply({ input: 'plan', hits: [hit('docs/plan.md')], done: false })
    await flushPromises()
    expect(mounted.showFile).not.toHaveBeenCalled()
    mounted.worker.reply({ input: 'plan', hits: [hit('docs/plan.md')] })
    await flushPromises()
    expect(mounted.showFile).toHaveBeenCalledExactlyOnceWith('docs/plan.md', undefined)
    mounted.wrapper.unmount()

    const empty = mountSearch()
    await empty.wrapper.get('input').setValue('xyz')
    press(empty.field, 'Enter')
    empty.worker.reply({ input: 'xyz', hits: [] })
    await flushPromises()
    expect(empty.wrapper.get('.hint').text()).toBe('Nichts passt zu „xyz“.')
    empty.worker.reply({ input: 'xyz', hits: [hit('xyz.md')] })
    await flushPromises()
    expect(empty.showFile).not.toHaveBeenCalled()
    empty.wrapper.unmount()
  })

  it('aus „Datei wählen“ füllt der Treffer das leere Feld, aus dem die Suche kam', async () => {
    const pinia = createPinia()
    setActivePinia(pinia)
    const owner = useViewStore().restorations
    const mounted = mountSearch({ target: { pane: 'p2', owner } })
    await search(mounted, 'plan', [hit('docs/plan.md')])
    press(mounted.field, 'Enter')
    await flushPromises()
    expect(mounted.fillPane).toHaveBeenCalledExactlyOnceWith('p2', { kind: 'file', path: 'docs/plan.md' })
    expect(mounted.showFile).not.toHaveBeenCalled()
    mounted.wrapper.unmount()
  })

  it('verwirft die Wahl, wenn die Felder inzwischen neu zugeordnet wurden', async () => {
    const mounted = mountSearch({ target: { pane: 'p2', owner: -1 } })
    await search(mounted, 'plan', [hit('docs/plan.md')])
    press(mounted.field, 'Enter')
    await flushPromises()
    expect(mounted.fillPane).not.toHaveBeenCalled()
    expect(mounted.showFile).not.toHaveBeenCalled()
    mounted.wrapper.unmount()
  })

  it('unter „Alle“ höchstens fünf Dateien, mit dem Weg in den Reiter', async () => {
    const mounted = mountSearch({ tab: 'all' })
    await search(
      mounted,
      'qq',
      ['a', 'b', 'c', 'd', 'e', 'f'].map((name) => hit(`src/${name}.qq`))
    )
    expect(mounted.wrapper.findAll('.group-head > span').map((head) => head.text())).toEqual(['Dateien'])
    expect(optionNames(mounted)).toHaveLength(5)
    // „Alle Dateien“ ist eine Zeile der Gruppe: ↑/↓ erreichen sie, Enter wechselt in den Reiter.
    const more = mounted.wrapper.get('[data-hit="files:more:files"]')
    expect(more.attributes('role')).toBe('option')
    expect(more.text()).toBe('Alle Dateien')
    await mounted.wrapper.get('input').trigger('keydown', { key: 'ArrowDown' })
    for (let step = 0; step < 6; step++) await mounted.wrapper.get('input').trigger('keydown', { key: 'ArrowDown' })
    expect(more.attributes('aria-selected')).toBe('true')
    await mounted.wrapper.get('input').trigger('keydown', { key: 'Enter' })
    mounted.worker.reply({ input: 'qq', hits: ['a', 'b', 'c', 'd', 'e', 'f'].map((name) => hit(`src/${name}.qq`)) })
    await flushPromises()
    expect(optionNames(mounted)).toHaveLength(6)
    mounted.wrapper.unmount()
  })

  it('auf der Startseite liest die Suche keine Dateien', () => {
    const pinia = createPinia()
    setActivePinia(pinia)
    useEnvironmentStore().environment = null
    useDialogsStore().openAppSearch()
    const mounted = mountWithApp(AppSearch, { attach: true, pinia, props: { tab: 'all' }, api: fakeApi() })
    expect(FakeSearchWorker.all).toHaveLength(0)
    expect(mounted.api.search.start).not.toHaveBeenCalled()
    mounted.wrapper.unmount()
  })
})

describe('Dateien aus der Suche zählen als zuletzt verwendet (suche/04 mit 05)', () => {
  /** Die Suche mit echten Aktionen der Ansicht; nur das Füllen eines Feldes ist ersetzt. */
  function mountCounting(target?: SearchTarget) {
    const pinia = createPinia()
    setActivePinia(pinia)
    useEnvironmentStore().environment = { name: 'Minimap', path: absolutePath('/repo') }
    recentOpensFollower().follow()
    useDialogsStore().openAppSearch('files', target)
    const mainView = useViewStore()
    const mainViewPanes = useViewPanesStore()
    vi.spyOn(mainViewPanes, 'fillPane').mockResolvedValue(true)
    const mounted = mountWithApp(AppSearch, { attach: true, pinia, props: { tab: 'files' }, api: fakeApi() })
    const worker = FakeSearchWorker.all.at(-1)!
    const field = mounted.wrapper.get('input').element as HTMLInputElement
    const fileNotes = () => mounted.api.recent.note.mock.calls.filter(([item]) => item.kind === 'file')
    return { ...mounted, mainView, worker, field, fileNotes }
  }

  async function openPlan(mounted: ReturnType<typeof mountCounting>, init: KeyboardEventInit = {}): Promise<void> {
    await mounted.wrapper.get('input').setValue('plan')
    mounted.worker.reply({ input: 'plan', hits: [hit('docs/plan.md')] })
    await flushPromises()
    press(mounted.field, 'Enter', init)
    await flushPromises()
  }

  it('Enter zählt die Datei genau einmal', async () => {
    const mounted = mountCounting()
    await openPlan(mounted)
    expect(mounted.fileNotes()).toEqual([[{ kind: 'file', id: 'docs/plan.md' }]])
    mounted.wrapper.unmount()
  })

  it('Strg+Enter zählt die Datei daneben genau einmal', async () => {
    const mounted = mountCounting()
    await openPlan(mounted, { ctrlKey: true })
    expect(mounted.fileNotes()).toEqual([[{ kind: 'file', id: 'docs/plan.md' }]])
    mounted.wrapper.unmount()
  })

  it('die Datei für ein leeres Feld zählt genau einmal', async () => {
    const pinia = createPinia()
    setActivePinia(pinia)
    const mounted = mountCounting({ pane: 'p2', owner: useViewStore().restorations })
    await openPlan(mounted)
    expect(useViewPanesStore().fillPane).toHaveBeenCalledOnce()
    expect(mounted.fileNotes()).toEqual([[{ kind: 'file', id: 'docs/plan.md' }]])
    mounted.wrapper.unmount()
  })
})
