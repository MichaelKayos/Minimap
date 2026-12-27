import { flushPromises } from '@vue/test-utils'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { defineComponent, effectScope, h, onMounted, type EffectScope } from 'vue'
import { mountWithApp } from '@tests/unit/mount'
import { session } from '@tests/unit/builders'
import type { EditGuard } from '@src/renderer/src/explorer/edit-guard'
import { activate, single, split, type Content, type Layout } from '@src/renderer/src/frame/layout'
import { liveText } from '@src/renderer/src/composables/use-announcer'
import { useGoCommands } from '@src/renderer/src/composables/use-go-commands'
import { useEditingStore } from '@src/renderer/src/stores/editing'
import { useViewStore } from '@src/renderer/src/stores/view'
import { useViewTabsStore } from '@src/renderer/src/stores/view-tabs'
import { useViewPanesStore } from '@src/renderer/src/stores/view-panes'
import LayoutArea from '@src/renderer/src/components/frame/LayoutArea.vue'
import MaximizeButton from '@src/renderer/src/components/frame/MaximizeButton.vue'
import PaneCloseButton from '@src/renderer/src/components/frame/PaneCloseButton.vue'
import type { Session } from '@src/shared/session'

// Die Anordnung mit echten Feldern, Teilern und Knöpfen; Vorschau und Leseansicht haben eigene Tests
// und stehen hier nur mit Titel, Vergrößern und ✕ wie in ihrer Kopfzeile (app-rahmen/38, 41, 42).
// Vorher E2E in 14e-felder-per-tastatur und 14b-felder-teilen-und-vergroessern (testing/37).

const header = (title: string, pane: string, onClose: () => void) =>
  h('header', [
    h('h1', title),
    h(MaximizeButton, { pane }),
    h(PaneCloseButton, { pane, showClose: useViewPanesStore().canClosePane(pane), onClose })
  ])

/** Je Aufbau einer Datei im Feld ihr Pfad: Was hier nicht dazukommt, wurde nicht neu aufgebaut. */
const fileMounts: string[] = []

const FileStub = defineComponent({
  props: { path: { type: String, required: true }, pane: { type: String, required: true } },
  emits: ['close'],
  setup(props, { emit }) {
    onMounted(() => fileMounts.push(props.path))
    return () => h('div', { class: 'file-preview' }, [header(props.path, props.pane, () => emit('close'))])
  }
})

const ReadingStub = defineComponent({
  props: { sessionId: { type: String, required: true }, pane: { type: String, required: true } },
  setup(props) {
    return () => h('div', { class: 'reading' }, [h('h1', props.sessionId)])
  }
})

const review = session({ id: 'a', title: 'Review', status: 'needs-you', location: 'background' })
const file = (path: string): Content => ({ kind: 'file', path })

let mounted: { unmount(): void } | undefined
/** Hält die Kürzel von `useGoCommands` (app-rahmen/98): Ohne Besitzer blieben sie am Fenster der folgenden Dateien. */
let commands: EffectScope | undefined
beforeEach(() => {
  liveText.value = ''
  fileMounts.length = 0
})
afterEach(() => {
  mounted?.unmount()
  mounted = undefined
  commands?.stop()
  commands = undefined
})

async function mountArea(layout: Layout, sessions: Session[] = []) {
  const result = mountWithApp(LayoutArea, {
    props: { sessions },
    stubs: { FilePreview: FileStub, ReadingView: ReadingStub, EdgeDropZones: true },
    attach: true
  })
  mounted = result.wrapper
  const mainView = useViewStore()
  const mainViewPanes = useViewPanesStore()
  mainViewPanes.measured({ width: 1200, height: 800 })
  await mainView.navigate({ type: 'arrange', layout })
  await flushPromises()
  commands = effectScope(true)
  const go = commands.run(() =>
    useGoCommands({
      backToGrid: () => Promise.resolve(),
      showArea: () => Promise.resolve(),
      reveal: () => {},
      sessions: () => sessions,
      currentId: () => undefined
    })
  )!
  /** Ein Eintrag unter „Gehe zu“, wie ihn Menü und Kürzel schicken. */
  const goTo = async (command: keyof typeof go) => {
    go[command]()
    await flushPromises()
  }
  const { wrapper } = result
  const fields = () => wrapper.findAll('section.field')
  const activeIndex = () => fields().findIndex((field) => field.classes('active'))
  const maximizeLabels = () => wrapper.findAll('button.maximize-pane').map((button) => button.attributes('aria-label'))
  return { ...result, mainView, goTo, fields, activeIndex, maximizeLabels }
}

/** README.md links (1), die zweite Datei rechts oben (2), darunter ein leeres Feld (3, aktiv). */
function threeFields(): Layout {
  const two = split(single('p7', file('README.md')), 'p7', 'right', 'p8', file('zwei.md'))
  return activate(split(two, 'p8', 'bottom', 'p9'), 'p9')
}

/** README.md links, die zweite Datei rechts (aktiv). */
const twoFields = (): Layout => split(single('p7', file('README.md')), 'p7', 'right', 'p8', file('zwei.md'))

describe('LayoutArea: Nachbarfeld per Kürzel, mit Ansage (app-rahmen/41)', () => {
  it('macht das Nachbarfeld aktiv und sagt Nummer, Zahl und Titel an; ohne Nachbarn bleibt alles', async () => {
    const { goTo, activeIndex, wrapper } = await mountArea(threeFields())
    expect(activeIndex()).toBe(2)
    await goTo('go-paneUp')
    expect(activeIndex()).toBe(1)
    expect(liveText.value).toBe('Feld 2 von 3: zwei.md')
    await goTo('go-paneLeft')
    expect(activeIndex()).toBe(0)
    expect(liveText.value).toBe('Feld 1 von 3: README.md')
    expect(wrapper.get('section.field.active h1').text()).toBe('README.md')
    // Links und oben von README.md liegt nichts: Es bleibt dort, ohne neue Ansage.
    liveText.value = ''
    await goTo('go-paneLeft')
    await goTo('go-paneUp')
    expect(activeIndex()).toBe(0)
    expect(liveText.value).toBe('')
    await goTo('go-paneRight')
    await goTo('go-paneDown')
    expect(activeIndex()).toBe(2)
    expect(liveText.value).toBe('Feld 3 von 3: Leeres Feld')
  })

  it('die Ansage einer Session nennt ihren Status als Wort', async () => {
    const layout = split(single('p7', { kind: 'session', id: review.id, reading: true }), 'p7', 'right', 'p8')
    const { goTo, activeIndex } = await mountArea(layout, [review])
    expect(activeIndex()).toBe(1)
    await goTo('go-paneLeft')
    expect(activeIndex()).toBe(0)
    expect(liveText.value).toBe('Feld 1 von 2: Review, braucht dich')
  })

  it('aus einem vergrößerten Feld stellt das Kürzel die Anordnung wieder her und wechselt', async () => {
    const { goTo, activeIndex, fields, wrapper } = await mountArea(threeFields())
    await goTo('go-paneUp')
    await goTo('go-maximize')
    expect(wrapper.get('section.field.active button.maximize-pane').attributes('aria-label')).toBe(
      'Anordnung wiederherstellen'
    )
    await goTo('go-paneLeft')
    expect(activeIndex()).toBe(0)
    expect(fields().map((field) => field.classes('covered'))).toEqual([false, false, false])
    expect(wrapper.find('button.maximize-pane[aria-label="Anordnung wiederherstellen"]').exists()).toBe(false)
  })

  it('jeder Teiler ist ein Schieberegler, den die Tastatur erreicht', async () => {
    const { wrapper } = await mountArea(threeFields())
    const dividers = wrapper.findAll('[role="separator"][aria-label="Teiler zwischen den Feldern"]')
    // Drei Felder, zwei Teilungen: zwei Teiler, senkrecht zwischen den Spalten, waagerecht zwischen den Zeilen.
    expect(dividers.map((divider) => divider.attributes('aria-orientation')).sort()).toEqual(['horizontal', 'vertical'])
    expect(dividers.every((divider) => divider.attributes('tabindex') === '0')).toBe(true)
  })
})

describe('LayoutArea: Feld schließen per Kürzel (app-rahmen/41)', () => {
  it('das Kürzel schließt das aktive Feld wie ✕, mit einem leeren Feld tut es nichts', async () => {
    const { goTo, fields } = await mountArea(threeFields())
    await goTo('go-closePane')
    expect(fields()).toHaveLength(2)
    await goTo('go-closePane')
    expect(fields()).toHaveLength(1)
    // Das letzte Feld mit Inhalt bleibt leer stehen; danach tut das Kürzel nichts mehr.
    await goTo('go-closePane')
    expect(fields()).toHaveLength(1)
    expect(fields()[0]!.find('h1').text()).toBe('Leeres Feld')
    await goTo('go-closePane')
    expect(fields()).toHaveLength(1)
  })

  it('fragt bei ungespeicherten Änderungen der Datei; Abbrechen lässt alles offen', async () => {
    const { goTo, fields, mainView } = await mountArea(twoFields())
    const editing = useEditingStore()
    const guard: EditGuard = {
      path: 'zwei.md',
      name: 'zwei.md',
      isDirty: () => true,
      canAutoSave: () => false,
      save: vi.fn(() => Promise.resolve(true)),
      autoSave: vi.fn(() => Promise.resolve(false)),
      snapshot: () => undefined
    }
    editing.register('p8', guard)
    void goTo('go-closePane')
    await vi.waitFor(() => expect(editing.asking).toBeDefined())
    expect(fields()).toHaveLength(2)
    editing.asking!.resolve('cancel')
    await flushPromises()
    expect(fields()).toHaveLength(2)
    expect(mainView.activePane).toBe('p8')
  })
})

describe('LayoutArea: Feld vorübergehend vergrößern (app-rahmen/42)', () => {
  it('mit einem Feld gibt es keinen Knopf, und das Kürzel tut nichts', async () => {
    const { goTo, fields, maximizeLabels } = await mountArea(single('p7', file('README.md')))
    expect(maximizeLabels()).toEqual([])
    await goTo('go-maximize')
    expect(useViewPanesStore().maximized).toBeUndefined()
    expect(fields()[0]!.classes('covered')).toBe(false)
    expect(maximizeLabels()).toEqual([])
  })

  it('Kürzel und Knopf verdecken die anderen Felder und die Teiler und stellen alles wieder her', async () => {
    const { goTo, fields, maximizeLabels, wrapper } = await mountArea(twoFields())
    const dividers = () => wrapper.findAll('[role="separator"]')
    expect(dividers()).toHaveLength(1)
    expect(maximizeLabels()).toEqual(['Vergrößern', 'Vergrößern'])

    await goTo('go-maximize')
    // Das andere Feld bleibt angehängt, nur unsichtbar und ohne Tastatur.
    expect(fields().map((field) => field.classes('covered'))).toEqual([true, false])
    expect(fields()[0]!.attributes('inert')).toBeDefined()
    expect(fields()[1]!.classes('maximized')).toBe(true)
    expect(dividers()).toHaveLength(0)
    expect(maximizeLabels()).toEqual(['Vergrößern', 'Anordnung wiederherstellen'])

    await goTo('go-maximize')
    expect(fields().map((field) => field.classes('covered'))).toEqual([false, false])
    expect(dividers()).toHaveLength(1)

    // Der Knopf tut dasselbe.
    await wrapper.get('section.field.active button.maximize-pane').trigger('click')
    expect(fields()[0]!.classes('covered')).toBe(true)
    await wrapper.get('section.field.active button.maximize-pane').trigger('click')
    expect(fields()[0]!.classes('covered')).toBe(false)
    expect(maximizeLabels()).toEqual(['Vergrößern', 'Vergrößern'])
  })

  it('Teilen hebt das Vergrößern auf', async () => {
    const { goTo, fields, maximizeLabels, wrapper } = await mountArea(twoFields())
    await goTo('go-maximize')
    await goTo('go-splitDown')
    expect(fields()).toHaveLength(3)
    expect(wrapper.findAll('h1').map((title) => title.text())).toContain('Leeres Feld')
    expect(fields().some((field) => field.classes('covered'))).toBe(false)
    expect(maximizeLabels()).toEqual(['Vergrößern', 'Vergrößern', 'Vergrößern'])
  })
})

// Vorher E2E in 14e-felder-per-tastatur und 14f-zurueck-und-vor, je „… ins Bild …“ (testing/47).
describe('LayoutArea: das aktive Feld kommt ins Bild, wenn der Hauptbereich rollt', () => {
  const original = Object.getOwnPropertyDescriptor(Element.prototype, 'scrollIntoView')
  const scrolled = vi.fn<(this: Element, options?: ScrollIntoViewOptions) => void>()
  beforeEach(() => {
    scrolled.mockReset()
    Object.defineProperty(Element.prototype, 'scrollIntoView', {
      configurable: true,
      value(this: Element, options?: ScrollIntoViewOptions) {
        scrolled.call(this, options)
      }
    })
  })
  afterEach(() => {
    if (original) Object.defineProperty(Element.prototype, 'scrollIntoView', original)
    else delete (Element.prototype as { scrollIntoView?: unknown }).scrollIntoView
  })
  const lastScrolled = () => {
    const call = scrolled.mock.contexts.at(-1) as Element | undefined
    return { pane: call?.getAttribute('data-pane'), options: scrolled.mock.calls.at(-1)?.[0] }
  }

  it('ein per Kürzel aktiv gewordenes und ein neu geteiltes Feld rollen „nearest“ ins Bild', async () => {
    const { goTo } = await mountArea(threeFields())
    await goTo('go-paneLeft')
    expect(lastScrolled()).toEqual({ pane: 'p7', options: { block: 'nearest', inline: 'nearest' } })
    await goTo('go-splitRight')
    const { pane } = lastScrolled()
    expect(pane).toBe(useViewStore().activePane)
    expect(pane).not.toBe('p7')
  })

  it('auch nach Zurück oder Vor kommt das wiederhergestellte aktive Feld ins Bild', async () => {
    const { mainView, activeIndex } = await mountArea(threeFields())
    const now = mainView.view
    scrolled.mockReset()
    await mainView.navigate({ type: 'restore', view: now })
    await flushPromises()
    expect(activeIndex()).toBe(2)
    expect(lastScrolled()).toEqual({ pane: mainView.activePane, options: { block: 'nearest', inline: 'nearest' } })
  })
})

describe('LayoutArea: Workspace → Seite → zurück baut nichts neu auf (app-rahmen/94, Entscheidung 20)', () => {
  it('die Felder bleiben dieselben, montiert und unsichtbar hinter der Seite', async () => {
    const { mainView, wrapper } = await mountArea(twoFields())
    expect(fileMounts).toEqual(['README.md', 'zwei.md'])
    const before = wrapper.findAll('section.field').map(({ element }) => element)
    await mainView.navigate({ type: 'page', kind: 'archive' })
    await flushPromises()
    expect(useViewTabsStore().frontTab?.kind).toBe('loose')
    expect(wrapper.get('.arrangement').attributes('inert')).toBeDefined()
    await useViewTabsStore().showWorkspace()
    await flushPromises()
    expect(fileMounts).toEqual(['README.md', 'zwei.md'])
    expect(wrapper.findAll('section.field').map(({ element }) => element)).toEqual(before)
    expect(wrapper.find('.arrangement[inert]').exists()).toBe(false)
  })

  it('erst ein Wechsel zwischen zwei Workspace-Tabs baut die Felder des Ziels neu auf', async () => {
    await mountArea(twoFields())
    const first = useViewTabsStore().frontTab!.id
    await useViewTabsStore().newWorkspaceTab()
    await flushPromises()
    await useViewTabsStore().showTab(first)
    await flushPromises()
    expect(fileMounts).toEqual(['README.md', 'zwei.md', 'README.md', 'zwei.md'])
  })
})
