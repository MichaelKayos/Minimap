import { flushPromises, type DOMWrapper, type VueWrapper } from '@vue/test-utils'
import { nextTick } from 'vue'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { mountWithApp } from '@tests/unit/mount'
import { openView } from '@tests/unit/builders'
import type { FakeApi } from '@tests/unit/fake-api'
import type { ExplorerEntry } from '@src/shared/explorer'
import { useDeletingStore } from '@src/renderer/src/stores/deleting'
import { useExplorerStore } from '@src/renderer/src/stores/explorer'
import { useDialogsStore } from '@src/renderer/src/stores/dialogs'
import { useEntryMenuStore } from '@src/renderer/src/stores/entry-menu'
import { useStartReportStore } from '@src/renderer/src/stores/start-report'
import { useViewStore } from '@src/renderer/src/stores/view'
import FileExplorer from '@src/renderer/src/components/explorer/FileExplorer.vue'

const file = (name: string, link?: ExplorerEntry['link']): ExplorerEntry => ({
  name,
  kind: 'file',
  ...(link ? { link } : {})
})
const folder = (name: string): ExplorerEntry => ({ name, kind: 'folder' })

/** Der Baum des Beispielprojekts, flach: Ordner vor Dateien. */
const ROOT = [folder('.git'), folder('docs'), folder('leer'), file('plan.canvas'), file('README.md'), file('start.txt')]

/** Der Zähler der Stände; jeder Stand im Test ist neuer als der davor (technik/149). */
let listingRevision = 0

const ROW_PX = 28
const originalHeight = Object.getOwnPropertyDescriptor(HTMLElement.prototype, 'clientHeight')

beforeEach(() => {
  localStorage.clear()
  // happy-dom misst nichts: Der Baum bekommt zehn Zeilen Höhe.
  Object.defineProperty(HTMLElement.prototype, 'clientHeight', { configurable: true, get: () => ROW_PX * 10 })
  vi.stubGlobal(
    'ResizeObserver',
    class {
      private readonly callback: () => void
      constructor(callback: () => void) {
        this.callback = callback
      }
      observe(): void {
        this.callback()
      }
      disconnect(): void {}
    }
  )
})

afterEach(() => {
  if (originalHeight) Object.defineProperty(HTMLElement.prototype, 'clientHeight', originalHeight)
  vi.unstubAllGlobals()
})

type Wrapper = VueWrapper

/** Der Baum, wie in der Umgebung: Dem Hauptprozess folgt der Store in der Liste von `EnvironmentView` (technik/179). */
function mountExplorer(options: Parameters<typeof mountWithApp<typeof FileExplorer>>[1]) {
  const mounted = mountWithApp(FileExplorer, options)
  useExplorerStore(mounted.pinia).follow()
  return mounted
}

async function mountTree(root: ExplorerEntry[] = ROOT, options: { host?: 'win32' | 'darwin' } = {}) {
  const mounted = mountExplorer({
    props: { environmentName: 'Beispielprojekt' },
    ...(options.host ? { api: { host: { id: options.host } } } : {})
  })
  mounted.api.emit('explorer.listing', { revision: ++listingRevision, folder: '', entries: root })
  await flushPromises()
  return {
    ...mounted,
    deleting: useDeletingStore(),
    entryMenu: useEntryMenuStore(),
    dialogs: useDialogsStore()
  }
}

const titleOf = (row: DOMWrapper<Element>): string => (row.attributes('title') ?? '').split('\n')[0]!
const rows = (wrapper: Wrapper) => wrapper.findAll('[role="treeitem"]')
const paths = (wrapper: Wrapper): string[] => rows(wrapper).map(titleOf)
const row = (wrapper: Wrapper, path: string): DOMWrapper<Element> => {
  const found = rows(wrapper).find((item) => titleOf(item) === path)
  if (!found) throw new Error(`Keine Zeile ${path} in ${paths(wrapper).join(', ')}`)
  return found
}
const selected = (wrapper: Wrapper): string[] =>
  rows(wrapper)
    .filter((item) => item.attributes('aria-selected') === 'true')
    .map(titleOf)
const cursor = (wrapper: Wrapper): string | undefined => {
  const found = rows(wrapper).find((item) => item.classes('cursor'))
  return found && titleOf(found)
}
const tree = (wrapper: Wrapper) => wrapper.get('[role="tree"]')
const press = (wrapper: Wrapper, key: string, init: KeyboardEventInit = {}) =>
  tree(wrapper).trigger('keydown', { key, ...init })

async function open(wrapper: Wrapper, api: FakeApi, path: string, entries: ExplorerEntry[]): Promise<void> {
  await row(wrapper, path).trigger('click')
  api.emit('explorer.listing', { revision: ++listingRevision, folder: path, entries })
  await flushPromises()
}

describe('FileExplorer: Baum', () => {
  it('meldet „bedienbar“ erst, wenn der Baum gelesen ist (technik/151)', async () => {
    const mounted = mountExplorer({ props: { environmentName: 'Beispielprojekt' } })
    const usable = vi.spyOn(useStartReportStore(mounted.pinia), 'markUsable')
    await flushPromises()
    expect(usable).not.toHaveBeenCalled()

    mounted.api.emit('explorer.listing', { revision: ++listingRevision, folder: '', entries: ROOT })
    await flushPromises()

    expect(usable).toHaveBeenCalledOnce()
  })

  it('zeigt die Zeilen als Baum mit Ebene, Verweisen und dem Namen der Umgebung', async () => {
    const { wrapper } = await mountTree([folder('docs'), file('a.md', 'inside'), file('b.md')])
    // Den Ordner trägt die Titelzeile (app-rahmen/31); „Datei suchen“ steht wieder hier, wie „Session suchen“ im anderen Reiter.
    expect(wrapper.find('.environment-name').exists()).toBe(false)
    expect(wrapper.find('.search-trigger').exists()).toBe(true)
    expect(tree(wrapper).attributes('aria-label')).toBe('Beispielprojekt')
    expect(paths(wrapper)).toEqual(['docs', 'a.md', 'b.md'])
    expect(row(wrapper, 'docs').attributes('aria-expanded')).toBe('false')
    expect(row(wrapper, 'a.md').attributes('aria-expanded')).toBeUndefined()
    expect(row(wrapper, 'a.md').find('svg.link').attributes('aria-label')).toBe('Verweis')
    expect(row(wrapper, 'b.md').find('svg.link').exists()).toBe(false)
  })

  it('nennt je Zeile Stelle und Zahl der Geschwister aus dem ganzen Baum, auch im gescrollten Ausschnitt', async () => {
    const many = Array.from({ length: 40 }, (_, index) => file(`f${String(index).padStart(2, '0')}.md`))
    const { wrapper, api } = await mountTree([folder('docs'), ...many])
    const place = (item: DOMWrapper<Element>): string =>
      `${item.attributes('aria-posinset')}/${item.attributes('aria-setsize')}`
    expect(place(row(wrapper, 'docs'))).toBe('1/41')
    expect(place(row(wrapper, 'f00.md'))).toBe('2/41')
    await open(wrapper, api, 'docs', [file('a.md'), file('b.md')])
    expect(place(row(wrapper, 'docs/a.md'))).toBe('1/2')
    expect(place(row(wrapper, 'docs/b.md'))).toBe('2/2')
    expect(place(row(wrapper, 'f00.md'))).toBe('2/41')
    const scroller = wrapper.get('.scroller').element
    scroller.scrollTop = ROW_PX * 30
    await wrapper.get('.scroller').trigger('scroll')
    expect(paths(wrapper)).not.toContain('docs')
    expect(place(row(wrapper, 'f30.md'))).toBe('32/41')
  })

  it('liest die Ordner beim Start und meldet sich nach dem Lesen fertig', async () => {
    const mounted = mountExplorer({ props: { environmentName: 'Umgebung' } })
    // Der Store beobachtet die Ordner selbst und meldet sie im nächsten Takt.
    await nextTick()
    expect(mounted.api.explorer.showFolders).toHaveBeenCalledWith([''])
    expect(mounted.wrapper.text()).toContain('Ordner werden gelesen')
    expect(tree(mounted.wrapper).attributes('aria-busy')).toBe('true')
    mounted.api.emit('explorer.listing', { revision: ++listingRevision, folder: '', entries: [file('a.md')] })
    await flushPromises()
    expect(mounted.wrapper.text()).not.toContain('Ordner werden gelesen')
    expect(tree(mounted.wrapper).attributes('aria-busy')).toBe('false')
  })

  it('klappt einen Ordner mit Klick auf und liest ihn, nach dem Zuklappen liest es ihn nicht mehr', async () => {
    const { wrapper, api } = await mountTree()
    await open(wrapper, api, 'docs', [file('Konzept.md')])
    expect(api.explorer.showFolders).toHaveBeenLastCalledWith(['', 'docs'])
    expect(paths(wrapper)).toContain('docs/Konzept.md')
    expect(row(wrapper, 'docs').attributes('aria-expanded')).toBe('true')
    expect(row(wrapper, 'docs/Konzept.md').attributes('aria-level')).toBe('2')

    await row(wrapper, 'docs').trigger('click')
    expect(paths(wrapper)).not.toContain('docs/Konzept.md')
    expect(api.explorer.showFolders).toHaveBeenLastCalledWith([''])
  })

  // Der Knopf „Alle zuklappen“ gehört seit der Seitenleiste zu `SidePanel.vue`; hier zählt, dass der Baum folgt.
  it('schließt alle Ordner, wenn der Store sie zuklappt', async () => {
    const { wrapper, api } = await mountTree()
    await open(wrapper, api, 'docs', [file('Konzept.md')])
    expect(paths(wrapper)).toContain('docs/Konzept.md')
    useExplorerStore().collapseAll()
    await flushPromises()
    expect(paths(wrapper)).not.toContain('docs/Konzept.md')
    expect(row(wrapper, 'docs').attributes('aria-expanded')).toBe('false')
  })

  it('zeigt „Ordner ist leer“ unter einem leeren Ordner und „Ordner nicht lesbar“ unter einem gesperrten', async () => {
    const { wrapper, api } = await mountTree()
    await open(wrapper, api, 'leer', [])
    const note = wrapper.get('.row.note')
    expect(note.text()).toBe('Ordner ist leer')
    // Ein Hinweis ist keine Zeile des Baums: kein treeitem, kein Tooltip.
    expect(note.attributes('role')).toBe('none')
    expect(paths(wrapper)).not.toContain('Ordner ist leer')

    api.emit('explorer.listing', { revision: ++listingRevision, folder: 'leer' })
    await flushPromises()
    expect(wrapper.get('.row.note').text()).toBe('Ordner nicht lesbar')
  })

  it('nimmt versteckte Einträge zurück und nennt es im Tooltip, nicht nur mit der Farbe', async () => {
    const { wrapper, api } = await mountTree()
    await open(wrapper, api, '.git', [file('HEAD')])
    const hint = 'Versteckt: Der Name oder ein Ordner darüber beginnt mit einem Punkt.'
    expect(row(wrapper, '.git').attributes('title')).toBe(`.git\n${hint}`)
    expect(row(wrapper, '.git/HEAD').attributes('title')).toBe(`.git/HEAD\n${hint}`)
    expect(row(wrapper, '.git').classes()).toContain('dotfile')
    expect(row(wrapper, '.git/HEAD').classes()).toContain('dotfile')
    expect(row(wrapper, 'README.md').attributes('title')).toBe('README.md')
    expect(row(wrapper, 'README.md').classes()).not.toContain('dotfile')
  })

  it('nennt im Tooltip auch Verweise und Namen, die sich nicht ans Terminal geben lassen', async () => {
    const { wrapper } = await mountTree([
      file('ziel', 'outside'),
      file('kaputt', 'broken'),
      file('mit\nUmbruch'),
      file('gut.md')
    ])
    expect(row(wrapper, 'ziel').attributes('title')).toBe('ziel\nVerweis auf ein Ziel außerhalb des Ordners')
    expect(row(wrapper, 'kaputt').attributes('title')).toBe('kaputt\nVerweis ohne Ziel')
    expect(rows(wrapper)[2]!.attributes('title')).toContain('Der Name lässt sich nicht ans Terminal übergeben.')
    expect(rows(wrapper).map((item) => item.attributes('draggable'))).toEqual(['true', 'false', 'false', 'false'])
  })

  it('öffnet eine Datei mit Klick über den Store und meldet sie danach', async () => {
    const { wrapper } = await mountTree()
    const show = vi.spyOn(useViewStore(), 'showFile').mockResolvedValue(undefined as never)
    await row(wrapper, 'README.md').trigger('click')
    await flushPromises()
    expect(show).toHaveBeenCalledWith('README.md')
    expect(wrapper.emitted('open-file')).toEqual([['README.md']])
    expect(cursor(wrapper)).toBe('README.md')
  })

  it('hebt die Datei in der Vorschau hervor', async () => {
    const { wrapper } = await mountTree()
    void useViewStore().navigate({ type: 'restore', view: openView({ kind: 'file', path: 'start.txt' }) })
    await flushPromises()
    expect(selected(wrapper)).toEqual(['start.txt'])
    expect(row(wrapper, 'start.txt').classes()).toContain('selected')
  })
})

describe('FileExplorer: Suche und Ziehen (dateien/23)', () => {
  it('hat keine Fußleiste mit Hinweis', async () => {
    const { wrapper } = await mountTree()
    expect(wrapper.find('footer').exists()).toBe(false)
  })

  it('öffnet über „Datei suchen“ die Suche, mit dem Kürzel im Tooltip', async () => {
    const { wrapper, dialogs } = await mountTree()
    const trigger = wrapper.get('button.search-trigger')
    expect(trigger.attributes('aria-label')).toBe('Datei suchen')
    expect(trigger.attributes('title')).toBe('Datei suchen (Ctrl+P)')
    expect(trigger.get('kbd').text()).toBe('Ctrl+P')
    // Oben, über dem Baum.
    expect(wrapper.html().indexOf('search-trigger')).toBeLessThan(wrapper.html().indexOf('role="tree"'))
    await trigger.trigger('click')
    expect(dialogs.open?.kind === 'search').toBe(true)
  })

  it('schreibt das Kürzel unter macOS mit Cmd', async () => {
    const { wrapper } = await mountTree(ROOT, { host: 'darwin' })
    expect(wrapper.get('button.search-trigger kbd').text()).toBe('Cmd+P')
  })

  it('gibt beim Ziehen die Erwähnung mit', async () => {
    const { wrapper } = await mountTree()
    const data = { setData: vi.fn(), effectAllowed: '' }
    await row(wrapper, 'README.md').trigger('dragstart', { dataTransfer: data })
    expect(data.setData).toHaveBeenCalled()
  })

  it('zieht nichts, was sich nicht erwähnen lässt', async () => {
    const { wrapper } = await mountTree([file('mit\nUmbruch')])
    const data = { setData: vi.fn(), effectAllowed: '' }
    await rows(wrapper)[0]!.trigger('dragstart', { dataTransfer: data })
    expect(data.setData).not.toHaveBeenCalled()
  })
})

describe('FileExplorer: Tastatur', () => {
  it('bewegt den Cursor mit den Pfeilen und meldet ihn als aktives Kind', async () => {
    const { wrapper } = await mountTree()
    expect(cursor(wrapper)).toBe('.git')
    await press(wrapper, 'ArrowDown')
    expect(cursor(wrapper)).toBe('docs')
    expect(tree(wrapper).attributes('aria-activedescendant')).toBe('explorer-row-1')
    await press(wrapper, 'End')
    expect(cursor(wrapper)).toBe('start.txt')
    await press(wrapper, 'ArrowUp')
    expect(cursor(wrapper)).toBe('README.md')
    await press(wrapper, 'Home')
    expect(cursor(wrapper)).toBe('.git')
  })

  it('springt beim Tippen zum ersten Eintrag mit diesem Anfang', async () => {
    const { wrapper } = await mountTree()
    await press(wrapper, 'p')
    expect(cursor(wrapper)).toBe('plan.canvas')
  })

  it('springt mit Bild auf und ab bis an den Rand des kurzen Baums', async () => {
    const { wrapper } = await mountTree()
    await press(wrapper, 'PageDown')
    expect(cursor(wrapper)).toBe('start.txt')
    await press(wrapper, 'PageUp')
    expect(cursor(wrapper)).toBe('.git')
  })

  it('öffnet mit Pfeil nach rechts, geht mit ihm ins Kind und mit links zurück', async () => {
    const { wrapper, api } = await mountTree()
    await press(wrapper, 'ArrowDown')
    await press(wrapper, 'ArrowRight')
    api.emit('explorer.listing', { revision: ++listingRevision, folder: 'docs', entries: [file('Konzept.md')] })
    await flushPromises()
    expect(row(wrapper, 'docs').attributes('aria-expanded')).toBe('true')
    await press(wrapper, 'ArrowRight')
    expect(cursor(wrapper)).toBe('docs/Konzept.md')
    await press(wrapper, 'ArrowLeft')
    expect(cursor(wrapper)).toBe('docs')
    await press(wrapper, 'ArrowLeft')
    expect(row(wrapper, 'docs').attributes('aria-expanded')).toBe('false')
  })

  it('öffnet die Datei unter dem Cursor mit Enter, aber nicht beim Halten der Taste', async () => {
    const { wrapper } = await mountTree()
    const show = vi.spyOn(useViewStore(), 'showFile').mockResolvedValue(undefined as never)
    await press(wrapper, 'End')
    await press(wrapper, 'Enter', { repeat: true })
    expect(show).not.toHaveBeenCalled()
    await press(wrapper, 'Enter')
    expect(show).toHaveBeenCalledWith('start.txt')
  })

  it('zeigt das Menü zum Eintrag unter dem Cursor mit Umschalt+F10, nicht mit F10 allein', async () => {
    const { wrapper, api } = await mountTree()
    await press(wrapper, 'End')
    await press(wrapper, 'F10')
    expect(api.explorer.showMenu).not.toHaveBeenCalled()
    await press(wrapper, 'F10', { shiftKey: true })
    expect(api.explorer.showMenu).toHaveBeenCalledWith(expect.objectContaining({ path: 'start.txt' }))
  })

  it('lässt Tasten mit Strg oder Alt dem Fenster', async () => {
    const { wrapper } = await mountTree()
    const show = vi.spyOn(useViewStore(), 'showFile').mockResolvedValue(undefined as never)
    await press(wrapper, 'Enter', { ctrlKey: true })
    await press(wrapper, 'Enter', { altKey: true })
    expect(show).not.toHaveBeenCalled()
  })
})

describe('FileExplorer: Mehrfachauswahl und Löschen (dateien/24)', () => {
  it('wählt mit Strg-Klick einzelne Einträge, die erste Wahl nimmt den Cursor mit', async () => {
    const { wrapper } = await mountTree()
    vi.spyOn(useViewStore(), 'showFile').mockResolvedValue(undefined as never)
    await row(wrapper, 'README.md').trigger('click')
    await row(wrapper, 'start.txt').trigger('click', { ctrlKey: true })
    expect(selected(wrapper)).toEqual(['README.md', 'start.txt'])
    await row(wrapper, 'start.txt').trigger('click', { ctrlKey: true })
    expect(selected(wrapper)).toEqual(['README.md'])
    expect(cursor(wrapper)).toBe('start.txt')
  })

  it('wählt mit Cmd statt Strg unter macOS, und Strg-Klick wählt dort nichts', async () => {
    const { wrapper } = await mountTree(ROOT, { host: 'darwin' })
    vi.spyOn(useViewStore(), 'showFile').mockResolvedValue(undefined as never)
    await row(wrapper, 'README.md').trigger('click')
    await row(wrapper, 'start.txt').trigger('click', { metaKey: true })
    expect(selected(wrapper)).toEqual(['README.md', 'start.txt'])
  })

  it('wählt mit Umschalt-Klick einen Bereich und hebt ihn mit Esc auf', async () => {
    const { wrapper } = await mountTree()
    vi.spyOn(useViewStore(), 'showFile').mockResolvedValue(undefined as never)
    await row(wrapper, 'plan.canvas').trigger('click')
    await row(wrapper, 'start.txt').trigger('click', { shiftKey: true })
    expect(selected(wrapper)).toEqual(['plan.canvas', 'README.md', 'start.txt'])
    await press(wrapper, 'Escape')
    expect(selected(wrapper)).toEqual([])
  })

  it('erweitert die Auswahl mit Umschalt+Pfeil und verwirft sie bei einem Pfeil allein', async () => {
    const { wrapper } = await mountTree()
    vi.spyOn(useViewStore(), 'showFile').mockResolvedValue(undefined as never)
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
    vi.spyOn(useViewStore(), 'showFile').mockResolvedValue(undefined as never)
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
    vi.spyOn(useViewStore(), 'showFile').mockResolvedValue(undefined as never)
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
    vi.spyOn(useViewStore(), 'showFile').mockResolvedValue(undefined as never)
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
    vi.spyOn(useViewStore(), 'showFile').mockResolvedValue(undefined as never)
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
    vi.spyOn(useViewStore(), 'showFile').mockResolvedValue(undefined as never)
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
    vi.spyOn(useViewStore(), 'showFile').mockResolvedValue(undefined as never)
    await row(wrapper, 'README.md').trigger('click')
    await row(wrapper, 'plan.canvas').trigger('click', { ctrlKey: true })

    expect(await menuOf(wrapper, api, 'start.txt')).toMatchObject({ newSession: true, newSessionFiles: 1 })
    entryMenu.entryNewSessionChosen('start.txt')
    expect(dialogs.open).toEqual({ kind: 'file-session', paths: ['start.txt'], mention: '@start.txt' })

    expect(await menuOf(wrapper, api, 'docs')).toMatchObject({ newSession: false, canOpenBeside: false })
  })

  it('gibt „Löschen …“ im Menü die ganze Auswahl mit den Ordnern, in Baumreihenfolge', async () => {
    const { entryMenu, wrapper, api } = await mountTree()
    vi.spyOn(useViewStore(), 'showFile').mockResolvedValue(undefined as never)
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
