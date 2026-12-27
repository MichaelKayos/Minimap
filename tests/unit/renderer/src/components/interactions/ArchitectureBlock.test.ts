// Ticket 50: Der Baustein architecture zeigt jede C4-Sicht als Diagramm und als Text. Eine Tastaturprüfung geht vom
// Kontext über Container und Komponenten zum Code und zurück; der Text nennt dieselben gerichteten Verbindungen und
// Namen wie die Zeichnung. Navigation, Auswahl und Zoom senden nichts an den Hauptprozess, auch nicht als Bericht.
import { flushPromises } from '@vue/test-utils'
import c4 from '@fixtures/agent-driven-interactions/c4/architecture.json'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import InteractionFrame from '@src/renderer/src/components/interactions/InteractionFrame.vue'
import QuickBlock from '@src/renderer/src/components/interactions/QuickBlock.vue'
import { openDecisions, sectionOf } from '@src/renderer/src/interactions/decision-list'
import { useInteractionExportStore } from '@src/renderer/src/stores/interaction-export'
import { entryPath, type EntryPath } from '@src/shared/brands'
import { explorer } from '@src/shared/contract/explorer'
import { interactions } from '@src/shared/contract/interactions'
import type { FrameItem } from '@src/shared/interactions/frame'
import { quickFrameOf } from '@src/shared/interactions/quick/read'
import { createFakeApi } from '@tests/unit/fake-api'
import { mountWithApp } from '@tests/unit/mount'
import { sid } from '@tests/fakes/session-id'

const opened = vi.hoisted(() => vi.fn())
vi.mock('@src/renderer/src/composables/use-open-file', () => ({ useOpenFile: () => opened }))

const content = { type: 'architecture', ...c4.model }
const frame = quickFrameOf(content)!
const item: FrameItem = {
  interactionId: 'i50',
  version: 1,
  sessionId: sid('s1'),
  state: 'published',
  block: 'architecture',
  purpose: 'report',
  question: frame.question,
  architecture: frame.architecture!
}

beforeEach(() => opened.mockReset())
afterEach(() => {
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

function mount(existing: EntryPath | null = entryPath('src', 'main', 'sessions', 'native-answers.ts')) {
  const api = createFakeApi()
  api.answer(explorer.existingFiles, (entries) => entries.map(() => existing))
  // Gesperrt wie im Rahmen eines Berichts: Navigation bleibt trotzdem bedienbar.
  return mountWithApp(QuickBlock, { props: { item, block: 'architecture', locked: true }, attach: true, api })
}

type Mounted = ReturnType<typeof mount>
const title = ({ wrapper }: Mounted) => wrapper.get('[data-test="c4-title"]').text()
const element = ({ wrapper }: Mounted, id: string) => wrapper.get(`[data-test="c4-element"][data-c4-element="${id}"]`)
/** Wie mit der Tastatur: Fokus auf den Knopf, dann Enter, das ein Knopf im Browser als Klick auslöst. */
async function press(target: ReturnType<Mounted['wrapper']['get']>): Promise<void> {
  const node = target.element
  if (!(node instanceof HTMLButtonElement)) throw new Error('Kein Knopf')
  node.focus()
  expect(document.activeElement).toBe(node)
  await target.trigger('keydown', { key: 'Enter' })
  await target.trigger('click')
  await flushPromises()
}
const transmitted = ({ api }: Mounted) =>
  [api.interactions.select, api.interactions.send, api.interactions.comment].some((call) => call.mock.calls.length)

describe('Baustein architecture', () => {
  it('führt per Tastatur vom Kontext über Container und Komponenten zum Code und zurück', async () => {
    const mounted = mount()
    expect(title(mounted)).toContain('Minimap im Kontext')
    for (const [id, next] of [
      ['mini', 'Anwendungen in Minimap'],
      ['main', 'Im Hauptprozess'],
      ['answers', 'Antwortprüfung im Code']
    ] as const) {
      await press(element(mounted, id))
      expect(element(mounted, id).attributes('aria-pressed')).toBe('true')
      await press(mounted.wrapper.get('[data-test="c4-down"]'))
      expect(title(mounted)).toContain(next)
    }
    for (const [back, id] of [
      ['Im Hauptprozess', 'answers'],
      ['Anwendungen in Minimap', 'main'],
      ['Minimap im Kontext', 'mini']
    ] as const) {
      await press(mounted.wrapper.get('[data-test="c4-back"]'))
      expect(title(mounted)).toContain(back)
      // Zurück an der Ausgangssicht mit der Auswahl von dort und dem Fokus darauf.
      expect(document.activeElement).toBe(element(mounted, id).element)
    }
    expect(mounted.wrapper.find('[data-test="c4-back"]').exists()).toBe(false)
    expect(transmitted(mounted)).toBe(false)
  })

  it('erreicht die Elternsicht direkt und jede der sieben Sichten über die Auswahl', async () => {
    const mounted = mount()
    const select = mounted.wrapper.get<HTMLSelectElement>('[data-test="c4-view-select"]')
    expect(select.findAll('option').map((option) => option.attributes('value'))).toEqual(
      c4.model.views.map((view) => view.id)
    )
    await select.setValue('code')
    expect(title(mounted)).toContain('Antwortprüfung im Code')
    await press(mounted.wrapper.get('[data-test="c4-up"]'))
    expect(title(mounted)).toContain('Im Hauptprozess')
    await select.setValue('deployment')
    expect(title(mounted)).toContain('Umgebung Lokal')
    expect(mounted.wrapper.findAll('[data-test="c4-group"]').map((group) => group.attributes('data-id'))).toEqual([
      'host',
      'runtime'
    ])
    expect(element(mounted, 'ui1').text()).toContain('Instanz: Chat')
    expect(transmitted(mounted)).toBe(false)
  })

  it('nennt im Text dieselben gerichteten Verbindungen und Namen wie die Zeichnung, im Ablauf nach Schritt', async () => {
    const mounted = mount()
    await mounted.wrapper.get<HTMLSelectElement>('[data-test="c4-view-select"]').setValue('dynamic')
    const drawn = mounted.wrapper
      .findAll('[data-test="c4-link"]')
      .map((label) => [
        label.get('[data-test="c4-link-action"]').text().replace(/\s+/g, ' '),
        label.get('[data-test="c4-link-protocol"]').text()
      ])
    expect(drawn).toEqual([
      ['1. ruft native.answer', 'IPC'],
      ['2. ordnet Anfrage zu', 'Aufruf'],
      ['3. leitet weiter', 'Port'],
      ['4. schreibt Antwort', 'stdio']
    ])
    const names = mounted.wrapper.findAll('[data-test="c4-element"] strong').map((name) => name.text())
    await press(mounted.wrapper.get('[data-test="c4-display-text"]'))
    expect(mounted.wrapper.get('[data-test="c4-text-links"]').element.tagName).toBe('OL')
    expect(mounted.wrapper.findAll('[data-test="c4-text-link"]').map((link) => link.text())).toEqual([
      'Chat → IPC-Route: ruft native.answer · IPC',
      'IPC-Route → Antwortprüfung: ordnet Anfrage zu · Aufruf',
      'Antwortprüfung → Claude-Adapter: leitet weiter · Port',
      'Claude-Adapter → Claude Code: schreibt Antwort · stdio'
    ])
    expect(mounted.wrapper.findAll('[data-test="c4-element"] strong').map((name) => name.text())).toEqual(names)
  })

  it('zeigt im Element Elementart, Name, Technik und Verantwortung als Text', async () => {
    const mounted = mount()
    await mounted.wrapper.get<HTMLSelectElement>('[data-test="c4-view-select"]').setValue('container')
    const lines = element(mounted, 'main')
      .findAll(':scope > span, :scope > strong')
      .map((line) => line.text().replace(/\s+/g, ' '))
    expect(lines).toEqual([
      'Container',
      'Hauptprozess',
      'Node.js',
      'Prüft die aktive Anfrage und vermittelt die Antwort.'
    ])
    // Ohne Technik fehlt nur diese Zeile; die Person bleibt als Elementart lesbar.
    const person = element(mounted, 'user').text().replace(/\s+/g, ' ')
    expect(person).toContain('Person')
    expect(person).toContain('Entwicklerin')
    expect(person).toContain('Beantwortet eine Frage zu ihrer laufenden Session.')
    expect(element(mounted, 'user').find('.note').exists()).toBe(false)
  })

  it('öffnet einen Beleg an der Zeile und markiert quellenlose Angaben als Annahme', async () => {
    const mounted = mount()
    expect(element(mounted, 'user').text()).toContain('Annahme')
    await press(element(mounted, 'user'))
    expect(mounted.wrapper.get('[data-test="c4-assumption"]').text()).toBe('Annahme')
    await mounted.wrapper.get<HTMLSelectElement>('[data-test="c4-view-select"]').setValue('code')
    await press(element(mounted, 'entry'))
    expect(mounted.wrapper.get('[data-test="c4-details"]').text()).toContain('Stand 144876501')
    await press(mounted.wrapper.get('[data-test="c4-open-source"]'))
    expect(mounted.api.explorer.existingFiles).toHaveBeenCalledWith(['src/main/sessions/native-answers.ts'])
    expect(opened).toHaveBeenCalledWith('src/main/sessions/native-answers.ts', { line: 33 })
    expect(transmitted(mounted)).toBe(false)
  })

  it('nennt in der Legende jede Elementart der Sicht, Grenze, Verbindung und Annahme als Wort', async () => {
    const mounted = mount()
    const legend = () => mounted.wrapper.get('[data-test="c4-legend"]')
    // Was ein Screenreader liest: der Text ohne die verborgenen Zeichen.
    const spoken = (entry: Element) => {
      const copy = entry.cloneNode(true) as Element
      for (const hidden of copy.querySelectorAll('[aria-hidden="true"]')) hidden.remove()
      return copy.textContent?.trim()
    }
    const words = () =>
      legend()
        .findAll('li')
        .map((entry) => spoken(entry.element))
    expect(legend().element.tagName).toBe('UL')
    expect(legend().attributes('aria-label')).toBe('Legende')
    // Kontext: Person und Systeme, eine Verbindung mit Aktion und Protokoll, der Nutzer ohne Beleg ist eine Annahme.
    expect(words()).toEqual(['Person', 'System', 'Verbindung: Aktion · Protokoll', 'Verbindung ohne Beleg', 'Annahme'])
    const select = mounted.wrapper.get<HTMLSelectElement>('[data-test="c4-view-select"]')
    await select.setValue('container')
    expect(words()).toEqual([
      'Person',
      'Container',
      'System',
      'Grenze',
      'Verbindung: Aktion · Protokoll',
      'Verbindung ohne Beleg',
      'Annahme'
    ])
    // Im Code sind alle Angaben belegt: Die Legende nennt keine Annahme, die es in der Sicht nicht gibt.
    await select.setValue('code')
    expect(words()).toEqual(['Code', 'Grenze', 'Verbindung: Aktion · Protokoll', 'Verbindung ohne Beleg'])
    // Die Farbe ist nur Beigabe: Muster und Pfeil sind verborgen, die Farbe ist dieselbe Klasse wie im Diagramm.
    for (const mark of legend().findAll('.swatch, .arrow')) expect(mark.attributes('aria-hidden')).toBe('true')
    expect(legend().get('.swatch').classes()).toContain('c4-kind-code')
    expect(element(mounted, 'entry').classes()).toContain('c4-kind-code')
    // In der Textansicht bleibt die Legende stehen.
    await press(mounted.wrapper.get('[data-test="c4-display-text"]'))
    expect(words()).toEqual(['Code', 'Grenze', 'Verbindung: Aktion · Protokoll', 'Verbindung ohne Beleg'])
    expect(transmitted(mounted)).toBe(false)
  })

  it('öffnet auch den Beleg einer Verbindung des gewählten Elements', async () => {
    const mounted = mount()
    await press(element(mounted, 'user'))
    await press(mounted.wrapper.get('[data-test="c4-open-link-source"]'))
    expect(mounted.api.explorer.existingFiles).toHaveBeenCalledWith(['src/main/ipc/routes/native.ts'])
    expect(opened).toHaveBeenCalledWith(expect.any(String), { line: 12 })
  })

  it('meldet eine Belegdatei außerhalb der Umgebung als Wort', async () => {
    const mounted = mount(null)
    await mounted.wrapper.get<HTMLSelectElement>('[data-test="c4-view-select"]').setValue('code')
    await press(element(mounted, 'entry'))
    await press(mounted.wrapper.get('[data-test="c4-open-source"]'))
    expect(opened).not.toHaveBeenCalled()
    expect(mounted.wrapper.get('[data-test="c4-details"] [role="status"]').text()).toBe('Datei nicht in der Umgebung')
  })

  // Wie Review A17 bei den Datenknoten: Ein gescheiterter Abruf ist keine fehlende Datei.
  it('nennt einen gescheiterten Abruf beim Öffnen eines Belegs als eigenes Wort', async () => {
    const mounted = mount()
    await mounted.wrapper.get<HTMLSelectElement>('[data-test="c4-view-select"]').setValue('code')
    await press(element(mounted, 'entry'))
    mounted.api.explorer.existingFiles.mockRejectedValue(new Error('IPC'))
    await press(mounted.wrapper.get('[data-test="c4-open-source"]'))
    expect(opened).not.toHaveBeenCalled()
    expect(mounted.wrapper.get('[data-test="c4-details"] [role="status"]').text()).toBe('Stelle nicht geöffnet')
  })

  // I14: Der Export nimmt die Sicht, die hier gezeigt ist; sie bleibt dabei lokal, nichts geht an den Hauptprozess.
  it('nennt dem Export die gezeigte Sicht', async () => {
    const mounted = mount()
    const views = useInteractionExportStore().views
    expect(views.get('i50')).toBe('context')
    await mounted.wrapper.get<HTMLSelectElement>('[data-test="c4-view-select"]').setValue('container')
    expect(views.get('i50')).toBe('container')
    expect(transmitted(mounted)).toBe(false)
  })

  it('zoomt in Grenzen, ohne Sicht oder Auswahl zu ändern', async () => {
    const mounted = mount()
    await press(element(mounted, 'mini'))
    for (let step = 0; step < 4; step++) await press(mounted.wrapper.get('[data-test="c4-zoom-in"]'))
    expect(mounted.wrapper.get('[data-test="c4-zoom-reset"]').text()).toBe('200 %')
    expect(mounted.wrapper.get('[data-test="c4-zoom-in"]').attributes('disabled')).toBeDefined()
    expect(element(mounted, 'mini').attributes('aria-pressed')).toBe('true')
    expect(title(mounted)).toContain('Minimap im Kontext')
    expect(transmitted(mounted)).toBe(false)
  })

  it('steht im Rahmen als Bericht ohne Antwort: kein Zähler, keine Aktionen, keine Vorschau, Strg+Enter sendet nichts', async () => {
    expect(openDecisions([item])).toBe(0)
    expect(sectionOf(item)).toBe('learn')
    vi.stubGlobal(
      'ResizeObserver',
      class {
        observe(): void {}
        disconnect(): void {}
      }
    )
    vi.stubGlobal('matchMedia', () => ({ addEventListener: () => {}, removeEventListener: () => {} }))
    const api = createFakeApi()
    api.answer(interactions.open, () => ({ local: true }))
    const { wrapper } = mountWithApp(InteractionFrame, { props: { item }, attach: true, api })
    await flushPromises()
    expect(wrapper.find('[data-test="block-architecture"]').exists()).toBe(true)
    expect(wrapper.find('.frame-foot .actions').exists()).toBe(false)
    expect(wrapper.find('[data-test="recipient"]').exists()).toBe(false)
    const mini = wrapper.get('[data-c4-element="mini"]')
    await mini.trigger('click')
    await wrapper.get('[data-test="c4-down"]').trigger('click')
    await flushPromises()
    expect(wrapper.get('[data-test="c4-title"]').text()).toContain('Anwendungen in Minimap')
    await wrapper.get('[data-test="c4-title"]').trigger('keydown', { key: 'Enter', ctrlKey: true, metaKey: true })
    await flushPromises()
    for (const call of [api.interactions.select, api.interactions.send, api.interactions.comment])
      expect(call).not.toHaveBeenCalled()
  })
})
