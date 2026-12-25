import { flushPromises } from '@vue/test-utils'
import { describe, expect, it, vi } from 'vitest'
import type { FakeApi } from '@tests/unit/fake-api'
import { useExplorerStore } from '@src/renderer/src/stores/explorer'
import { useViewStore } from '@src/renderer/src/stores/view'
import { useViewTabsStore } from '@src/renderer/src/stores/view-tabs'
import { useViewOpenStore } from '@src/renderer/src/stores/view-open'
import {
  ROOT,
  type Wrapper,
  cursor,
  explorerTree,
  file,
  folder,
  paths,
  press,
  row,
  selected,
  useExplorerDom
} from './FileExplorer.testutil'

useExplorerDom()

/** Der Zähler der Stände; jeder Stand im Test ist neuer als der davor (architecture/82). */
let listingRevision = 0
const { mountTree, open } = explorerTree(() => ++listingRevision)

describe('FileExplorer: Mehrfachauswahl und Löschen (dateien/24)', () => {
  it('wählt mit Strg-Klick einzelne Einträge, die erste Wahl nimmt den Cursor mit', async () => {
    const { wrapper } = await mountTree()
    vi.spyOn(useViewOpenStore(), 'showAlone').mockResolvedValue(true)
    await row(wrapper, 'README.md').trigger('click')
    await row(wrapper, 'start.txt').trigger('click', { ctrlKey: true })
    expect(selected(wrapper)).toEqual(['README.md', 'start.txt'])
    await row(wrapper, 'start.txt').trigger('click', { ctrlKey: true })
    expect(selected(wrapper)).toEqual(['README.md'])
    expect(cursor(wrapper)).toBe('start.txt')
  })

  it('wählt mit Cmd statt Strg unter macOS, und Strg-Klick wählt dort nichts', async () => {
    const { wrapper } = await mountTree(ROOT, { host: 'darwin' })
    vi.spyOn(useViewOpenStore(), 'showAlone').mockResolvedValue(true)
    await row(wrapper, 'README.md').trigger('click')
    await row(wrapper, 'start.txt').trigger('click', { metaKey: true })
    expect(selected(wrapper)).toEqual(['README.md', 'start.txt'])
  })

  it('wählt mit Umschalt-Klick einen Bereich und hebt ihn mit Esc auf', async () => {
    const { wrapper } = await mountTree()
    vi.spyOn(useViewOpenStore(), 'showAlone').mockResolvedValue(true)
    await row(wrapper, 'plan.canvas').trigger('click')
    await row(wrapper, 'start.txt').trigger('click', { shiftKey: true })
    expect(selected(wrapper)).toEqual(['plan.canvas', 'README.md', 'start.txt'])
    await press(wrapper, 'Escape')
    expect(selected(wrapper)).toEqual([])
  })

  it('erweitert die Auswahl mit Umschalt+Pfeil und verwirft sie bei einem Pfeil allein', async () => {
    const { wrapper } = await mountTree()
    vi.spyOn(useViewOpenStore(), 'showAlone').mockResolvedValue(true)
    await row(wrapper, 'plan.canvas').trigger('click')
    await press(wrapper, 'ArrowDown', { shiftKey: true })
    expect(selected(wrapper)).toEqual(['plan.canvas', 'README.md'])
    await press(wrapper, 'ArrowDown', { shiftKey: true })
    expect(selected(wrapper)).toEqual(['plan.canvas', 'README.md', 'start.txt'])
    await press(wrapper, 'ArrowUp')
    expect(selected(wrapper)).toEqual([])
  })

  it('löscht mit Entf die Auswahl in Baumreihenfolge', async () => {
    const { wrapper, deleting } = await mountTree()
    vi.spyOn(useViewOpenStore(), 'showAlone').mockResolvedValue(true)
    const remove = vi.spyOn(deleting, 'remove').mockResolvedValue(undefined as never)
    await row(wrapper, 'start.txt').trigger('click')
    await row(wrapper, 'plan.canvas').trigger('click', { ctrlKey: true })
    await press(wrapper, 'Delete')
    expect(remove).toHaveBeenCalledWith(['plan.canvas', 'start.txt'])
  })

  it('löscht ohne Auswahl den Eintrag unter dem Cursor', async () => {
    const { wrapper, deleting } = await mountTree()
    const remove = vi.spyOn(deleting, 'remove').mockResolvedValue(undefined as never)
    await press(wrapper, 'ArrowDown')
    await press(wrapper, 'Delete')
    expect(remove).toHaveBeenCalledWith(['docs'])
  })

  it('löscht beim Halten der Taste nur einmal und nicht mit Strg', async () => {
    const { wrapper, deleting } = await mountTree()
    const remove = vi.spyOn(deleting, 'remove').mockResolvedValue(undefined as never)
    await press(wrapper, 'Delete', { repeat: true })
    await press(wrapper, 'Delete', { ctrlKey: true })
    expect(remove).not.toHaveBeenCalled()
  })

  it('löscht unter macOS mit Cmd+Rücktaste und nicht mit Entf', async () => {
    const { wrapper, deleting } = await mountTree(ROOT, { host: 'darwin' })
    const remove = vi.spyOn(deleting, 'remove').mockResolvedValue(undefined as never)
    await press(wrapper, 'Delete')
    expect(remove).not.toHaveBeenCalled()
    await press(wrapper, 'Backspace', { metaKey: true })
    expect(remove).toHaveBeenCalledWith(['.git'])
  })

  it('setzt den Cursor nach dem Löschen auf den nächsten Eintrag, der bleibt, und leert die Auswahl', async () => {
    const { wrapper, deleting } = await mountTree()
    vi.spyOn(useViewOpenStore(), 'showAlone').mockResolvedValue(true)
    await row(wrapper, 'plan.canvas').trigger('click')
    await row(wrapper, 'README.md').trigger('click', { shiftKey: true })
    expect(selected(wrapper)).toEqual(['plan.canvas', 'README.md'])

    deleting.current = { targets: ['plan.canvas', 'README.md'] }
    await flushPromises()
    deleting.current = { targets: ['plan.canvas', 'README.md'], deleted: ['plan.canvas', 'README.md'] }
    await flushPromises()
    expect(selected(wrapper)).toEqual([])
    expect(cursor(wrapper)).toBe('start.txt')
  })

  it('zeigt Kreis und Wort an Einträgen, die gerade gelöscht werden, und nimmt sie danach zurück', async () => {
    const { wrapper, deleting } = await mountTree()
    deleting.inProgress = ['docs']
    await flushPromises()
    const busy = row(wrapper, 'docs')
    expect(busy.attributes('aria-busy')).toBe('true')
    expect(busy.text()).toContain('wird gelöscht …')
    expect(busy.find('.spinner').exists()).toBe(true)
    expect(row(wrapper, 'start.txt').attributes('aria-busy')).toBeUndefined()
    deleting.inProgress = []
    await flushPromises()
    expect(row(wrapper, 'docs').attributes('aria-busy')).toBeUndefined()
    expect(row(wrapper, 'docs').text()).not.toContain('wird gelöscht')
  })

  it('lässt Auswahl und Cursor stehen, wenn das Löschen abgebrochen wurde', async () => {
    const { wrapper, deleting } = await mountTree()
    vi.spyOn(useViewOpenStore(), 'showAlone').mockResolvedValue(true)
    await row(wrapper, 'plan.canvas').trigger('click')
    await row(wrapper, 'README.md').trigger('click', { shiftKey: true })
    deleting.current = { targets: ['plan.canvas'] }
    await flushPromises()
    deleting.current = { targets: ['plan.canvas'], deleted: [] }
    await flushPromises()
    expect(selected(wrapper)).toEqual(['plan.canvas', 'README.md'])
  })

  it('verliert Einträge der Auswahl, die der Baum nicht mehr zeigt', async () => {
    const { wrapper, api } = await mountTree()
    vi.spyOn(useViewOpenStore(), 'showAlone').mockResolvedValue(true)
    await open(wrapper, api, 'docs', [file('Konzept.md')])
    await row(wrapper, 'docs/Konzept.md').trigger('click')
    await row(wrapper, 'start.txt').trigger('click', { ctrlKey: true })
    expect(selected(wrapper)).toEqual(['docs/Konzept.md', 'start.txt'])
    useExplorerStore().toggle('docs')
    await flushPromises()
    expect(selected(wrapper)).toEqual(['start.txt'])
  })
})

describe('FileExplorer: „Neue Session mit Datei…“ (session-templates/10)', () => {
  /** Das Menü zu einem Eintrag, wie der Hauptprozess es aufbaut. */
  async function menuOf(wrapper: Wrapper, api: FakeApi, path: string) {
    api.explorer.showMenu.mockClear()
    await row(wrapper, path).trigger('contextmenu')
    return api.explorer.showMenu.mock.calls.at(-1)![0]
  }

  it('nimmt alle markierten Dateien in Baumreihenfolge mit, den Ordner nicht', async () => {
    const { dialogs, entryMenu, wrapper, api } = await mountTree([
      folder('docs'),
      file('plan.canvas'),
      file('README.md'),
      file('mit Leerzeichen.md'),
      file('start.txt')
    ])
    vi.spyOn(useViewOpenStore(), 'showAlone').mockResolvedValue(true)
    // Gewählt wird andersherum, als der Baum steht.
    await row(wrapper, 'mit Leerzeichen.md').trigger('click')
    await row(wrapper, 'README.md').trigger('click', { ctrlKey: true })
    await row(wrapper, 'docs').trigger('click', { ctrlKey: true })
    expect(selected(wrapper)).toEqual(['docs', 'mit Leerzeichen.md', 'README.md'])

    const menu = await menuOf(wrapper, api, 'README.md')
    expect(menu).toEqual({
      path: 'README.md',
      canInsert: false,
      canOpenBeside: true,
      newSession: true,
      newSessionFiles: 2
    })
    entryMenu.entryNewSessionChosen('README.md')
    expect(dialogs.open).toEqual({
      kind: 'file-session',
      paths: ['mit Leerzeichen.md', 'README.md'],
      mention: '@"mit Leerzeichen.md" @README.md'
    })
  })

  it('bietet für eine Datei außerhalb der Auswahl nur sie an, und für einen Ordner nichts', async () => {
    const { dialogs, entryMenu, wrapper, api } = await mountTree()
    vi.spyOn(useViewOpenStore(), 'showAlone').mockResolvedValue(true)
    await row(wrapper, 'README.md').trigger('click')
    await row(wrapper, 'plan.canvas').trigger('click', { ctrlKey: true })

    expect(await menuOf(wrapper, api, 'start.txt')).toMatchObject({ newSession: true, newSessionFiles: 1 })
    entryMenu.entryNewSessionChosen('start.txt')
    expect(dialogs.open).toEqual({ kind: 'file-session', paths: ['start.txt'], mention: '@start.txt' })

    expect(await menuOf(wrapper, api, 'docs')).toMatchObject({ newSession: false, canOpenBeside: false })
  })

  it('gibt „Löschen …“ im Menü die ganze Auswahl mit den Ordnern, in Baumreihenfolge', async () => {
    const { entryMenu, wrapper, api } = await mountTree()
    vi.spyOn(useViewOpenStore(), 'showAlone').mockResolvedValue(true)
    await row(wrapper, 'README.md').trigger('click')
    await row(wrapper, 'docs').trigger('click', { ctrlKey: true })
    await menuOf(wrapper, api, 'README.md')
    expect(entryMenu.entryMenuTargets('README.md')).toEqual(['docs', 'README.md'])
  })
})

describe('FileExplorer: erste Taste vor der ersten Messung (dateien/27)', () => {
  it('springt auch dann, wenn der ResizeObserver noch nicht gemeldet hat', async () => {
    // Der Beobachter meldet nie: Höhe und Cursor sind im Baum noch nicht berechnet, das Element ist es schon.
    vi.stubGlobal(
      'ResizeObserver',
      class {
        observe(): void {}
        disconnect(): void {}
      }
    )
    const { wrapper } = await mountTree()
    expect(paths(wrapper).length).toBeGreaterThan(0)
    await press(wrapper, 'p')
    expect(cursor(wrapper)).toBe('plan.canvas')
  })
})

describe('FileExplorer: in neuem Tab öffnen (app-rahmen/92)', () => {
  it('ein Mittelklick öffnet die Datei in einem festen Tab; an Ordnern nichts', async () => {
    const { wrapper } = await mountTree()
    const view = useViewStore()
    const viewTabs = useViewTabsStore()
    await row(wrapper, 'docs').trigger('auxclick', { button: 1 })
    await row(wrapper, 'README.md').trigger('auxclick', { button: 1 })
    await flushPromises()
    expect(viewTabs.tabList.map(({ kind }) => kind)).toEqual(['loose', 'kept'])
    expect(view.contentOf(view.activePane)).toEqual({ kind: 'file', path: 'README.md' })
  })

  it('Strg+Klick bleibt Auswahl und öffnet keinen Tab', async () => {
    const { wrapper } = await mountTree()
    const viewTabs = useViewTabsStore()
    await row(wrapper, 'start.txt').trigger('click', { ctrlKey: true })
    await flushPromises()
    expect(selected(wrapper)).toEqual(['start.txt'])
    expect(viewTabs.tabList).toHaveLength(1)
  })
})
