import { useDeletingStore } from '@src/renderer/src/stores/deleting'
import { flushPromises, type DOMWrapper } from '@vue/test-utils'
import { nextTick } from 'vue'
import { describe, expect, it, vi } from 'vitest'
import { openView } from '@tests/unit/builders'
import { useExplorerStore } from '@src/renderer/src/stores/explorer'
import { useStartReportStore } from '@src/renderer/src/stores/start-report'
import { useViewStore } from '@src/renderer/src/stores/view'
import { useViewOpenStore } from '@src/renderer/src/stores/view-open'
import {
  ROOT,
  ROW_PX,
  cursor,
  explorerTree,
  file,
  folder,
  mountExplorer,
  paths,
  press,
  row,
  rows,
  selected,
  tree,
  useExplorerDom
} from './FileExplorer.testutil'

useExplorerDom()

/** Der Zähler der Stände; jeder Stand im Test ist neuer als der davor (architecture/82). */
let listingRevision = 0
const { mountTree, open } = explorerTree(() => ++listingRevision)

describe('FileExplorer: Baum', () => {
  it('meldet „bedienbar“ erst, wenn der Baum gelesen ist (performance/03)', async () => {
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
    // Den Ordner trägt die Titelzeile (app-rahmen/31).
    expect(wrapper.find('.environment-name').exists()).toBe(false)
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

  it('meldet den Baum bis zum Abschluss der Papierkorboperation als beschäftigt', async () => {
    const { wrapper } = await mountTree()
    const deleting = useDeletingStore()
    deleting.inProgress = ['f00.md']
    await nextTick()
    expect(tree(wrapper).attributes('aria-busy')).toBe('true')
    deleting.inProgress = []
    await nextTick()
    expect(tree(wrapper).attributes('aria-busy')).toBe('false')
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
    const show = vi.spyOn(useViewOpenStore(), 'showAlone').mockResolvedValue(true)
    await row(wrapper, 'README.md').trigger('click')
    await flushPromises()
    expect(show).toHaveBeenCalledWith({ kind: 'file', path: 'README.md' })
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

  it('hat kein Feld „Datei suchen“ und keine Knöpfe über dem Baum; „Alle zuklappen“ steht in der Kopfzeile (app-rahmen/63, app-rahmen/66)', async () => {
    const { wrapper } = await mountTree()
    expect(wrapper.find('.search-trigger').exists()).toBe(false)
    expect(wrapper.find('button[aria-label="Alle zuklappen"]').exists()).toBe(false)
    expect(wrapper.find('.tools').exists()).toBe(false)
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

  it('lässt `/` für die Suche der Seitenleiste durch, statt zu springen (app-rahmen/63)', async () => {
    const { wrapper } = await mountTree()
    await press(wrapper, 'ArrowDown')
    const before = cursor(wrapper)
    const event = new KeyboardEvent('keydown', { key: '/', bubbles: true, cancelable: true })
    tree(wrapper).element.dispatchEvent(event)
    await nextTick()
    expect(event.defaultPrevented).toBe(false)
    expect(cursor(wrapper)).toBe(before)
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
    const show = vi.spyOn(useViewOpenStore(), 'showAlone').mockResolvedValue(true)
    await press(wrapper, 'End')
    await press(wrapper, 'Enter', { repeat: true })
    expect(show).not.toHaveBeenCalled()
    await press(wrapper, 'Enter')
    expect(show).toHaveBeenCalledWith({ kind: 'file', path: 'start.txt' })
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
    const show = vi.spyOn(useViewOpenStore(), 'showAlone').mockResolvedValue(true)
    await press(wrapper, 'Enter', { ctrlKey: true })
    await press(wrapper, 'Enter', { altKey: true })
    expect(show).not.toHaveBeenCalled()
  })
})
