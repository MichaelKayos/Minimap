// Ticket 30: Der Baustein report zeigt Befunde, Belege und Prüfungen über denselben Datenbestand. Tabelle, Diagramm,
// Filter und Belegansicht nennen dieselben Befunde mit derselben Revision; eine fehlende Quelle und eine ungeprüfte
// Behauptung bleiben als solche sichtbar, ein fehlender Test erscheint nie als bestanden. Die Stelle öffnet nur auf
// Klick und nur die bestätigte Datei; daraus entsteht keine Freigabe und nichts geht an die Fragen des Hauptprozesses.
// Im Rahmen ist der Bericht eine Informationsseite: keine Vorschau, kein Senden, kein Ablehnen.
import { flushPromises } from '@vue/test-utils'
import report from '@fixtures/agent-driven-interactions/quick/report.json'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import InteractionFrame from '@src/renderer/src/components/interactions/InteractionFrame.vue'
import ReportBlock from '@src/renderer/src/components/interactions/ReportBlock.vue'
import { entryPath, type EntryPath } from '@src/shared/brands'
import { explorer } from '@src/shared/contract/explorer'
import { interactions } from '@src/shared/contract/interactions'
import { frameItemOf, type FrameItem } from '@src/shared/interactions/frame'
import { openInteraction, readCreateRequest } from '@src/shared/interactions/interaction'
import { createFakeApi } from '@tests/unit/fake-api'
import { mountWithApp } from '@tests/unit/mount'
import { iid, ok, owner } from '@tests/unit/shared/interactions/interactions.testutil'

const opened = vi.hoisted(() => vi.fn())
vi.mock('@src/renderer/src/composables/use-open-file', () => ({ useOpenFile: () => opened }))

const SERVER = 'src/main/adapters/claude-native/request.ts'
const GONE = 'src/main/adapters/claude-native/old-start.ts'
const INIT = 'src/main/adapters/claude-native/activities.ts'
const itemOf = (): FrameItem => frameItemOf(openInteraction(iid('i30'), owner, ok(readCreateRequest(report.example))))!

beforeEach(() => opened.mockReset())
afterEach(() => {
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

/** Der Hauptprozess bestätigt request.ts; old-start.ts liegt nicht in der Umgebung. */
function mount(item = itemOf()) {
  const api = createFakeApi()
  api.answer(explorer.existingFiles, (entries) =>
    entries.map((entry): EntryPath | null => (entry === GONE ? null : entryPath(entry)))
  )
  const mounted = mountWithApp(ReportBlock, { props: { item }, attach: true, api })
  return mounted
}

type Wrapper = ReturnType<typeof mount>['wrapper']
const tableIds = (wrapper: Wrapper) =>
  wrapper.findAll('[data-test="report-table"] tbody button').map((button) => button.attributes('data-id'))
const states = (wrapper: Wrapper) =>
  wrapper.findAll('[data-test="report-table"] tbody td.state').map((cell) => cell.text())
const pick = async (wrapper: Wrapper, id: string) => {
  await wrapper.get(`button[data-id="${id}"]`).trigger('click')
  await flushPromises()
}
const buttonNamed = (wrapper: Wrapper, name: string) => wrapper.findAll('button').find((each) => each.text() === name)!
/** Ob irgendein Aufruf an die Fragen oder ihre Freigaben ging. */
const transmitted = (api: ReturnType<typeof mount>['api']) =>
  [
    api.interactions.select,
    api.interactions.send,
    api.interactions.comment,
    api.interactions.confirmRequest,
    api.interactionAccess.choose,
    api.interactionAccess.decideFile,
    api.interactionAccess.decideNetwork
  ].some((call) => call.mock.calls.length)

describe('Baustein report', () => {
  it('nennt Revision, Zählung und je Befund den Zustand des Belegs als Wort', async () => {
    const { wrapper, api } = mount()
    expect(states(wrapper)).toEqual(['Wird geprüft', 'Wird geprüft', 'Wird geprüft', 'Nicht prüfbar', 'Ungeprüft'])
    await flushPromises()
    expect(api.explorer.existingFiles).toHaveBeenCalledTimes(1)
    expect(api.explorer.existingFiles).toHaveBeenCalledWith([SERVER, INIT, GONE])
    expect(wrapper.get('[data-test="revision"]').text()).toBe('Stand 97a83bd4b')
    expect(wrapper.get('[data-test="counts"]').text()).toBe('1 belegt · 4 offen')
    expect(states(wrapper)).toEqual(['Belegt', 'Veraltet', 'Quelle fehlt', 'Nicht prüfbar', 'Ungeprüft'])
  })

  it('zeigt in Tabelle, Diagramm, Filter und Beleg dieselben Befunde mit derselben Revision', async () => {
    const { wrapper } = mount()
    await flushPromises()
    expect(tableIds(wrapper)).toEqual(['server', 'init', 'gone', 'web', 'return'])
    await buttonNamed(wrapper, 'Offen').trigger('click')
    expect(tableIds(wrapper)).toEqual(['init', 'gone', 'web', 'return'])
    await buttonNamed(wrapper, 'Diagramm').trigger('click')
    const chart = wrapper.get('[data-test="report-chart"]')
    expect(chart.findAll('button').map((button) => button.attributes('data-id'))).toEqual([
      'init',
      'gone',
      'web',
      'return'
    ])
    expect(chart.findAll('.label').map((label) => label.text())).toEqual([
      'Veraltet',
      'Quelle fehlt',
      'Nicht prüfbar',
      'Ungeprüft'
    ])
    await pick(wrapper, 'init')
    expect(wrapper.get('[data-test="report-evidence"] strong').text()).toBe('Die Initialisierung prüft die Serverliste')
    expect(wrapper.get('[data-test="report-evidence"] .meta').text()).toContain('Beleg aus 5f231bc4e')
    await buttonNamed(wrapper, 'Tabelle').trigger('click')
    expect(wrapper.get('button[data-id="init"]').attributes('aria-pressed')).toBe('true')
    await buttonNamed(wrapper, 'Belegt').trigger('click')
    expect(tableIds(wrapper)).toEqual(['server'])
  })

  it('lässt eine fehlende Quelle und eine ungeprüfte Behauptung als solche stehen, ohne Stelle zum Öffnen', async () => {
    const { wrapper } = mount()
    await flushPromises()
    await pick(wrapper, 'gone')
    expect(wrapper.get('[data-test="evidence-state"]').text()).toBe('Quelle fehlt')
    expect(wrapper.find('[data-test="open-source"]').exists()).toBe(false)
    await pick(wrapper, 'return')
    expect(wrapper.get('[data-test="evidence-state"]').text()).toBe('Ungeprüft')
    expect(wrapper.get('[data-test="report-evidence"] dl').text()).toContain('Es fehlt ein Versuch')
    expect(wrapper.find('[data-test="open-source"]').exists()).toBe(false)
  })

  it('weist Test und Anforderung getrennt aus; ohne Test oder Ergebnis ist nichts bestanden', async () => {
    const { wrapper } = mount()
    const rows = wrapper.findAll('[data-test="report-checks"] tbody tr').map((row) =>
      row
        .findAll('td')
        .map((cell) => cell.text())
        .join(' | ')
    )
    expect(rows).toEqual([
      'activities.test.ts | Bestanden | Geprüft',
      'request.test.ts | Fehlgeschlagen | Ungeprüft',
      'launch.test.ts | Nicht gelaufen | Ungeprüft',
      'Kein Test | Kein Test | Ungeprüft'
    ])
    expect(wrapper.get('[data-test="checked"]').text()).toBe('1 von 4 Anforderungen geprüft')
  })

  it('öffnet die Stelle an der Zeile erst auf Klick, fragt nur nach dieser Datei und gibt nichts frei', async () => {
    const { wrapper, api } = mount()
    await flushPromises()
    await pick(wrapper, 'server')
    expect(opened).not.toHaveBeenCalled()
    await wrapper.get('[data-test="open-source"]').trigger('click')
    await flushPromises()
    expect(api.explorer.existingFiles).toHaveBeenLastCalledWith([SERVER])
    expect(opened).toHaveBeenCalledWith(SERVER, { line: 54 })
    expect(transmitted(api)).toBe(false)
  })

  // Review B19: Ein veralteter Beleg öffnet den heutigen Stand als solchen, nicht an der Zeile einer anderen Revision.
  it('öffnet bei einem veralteten Beleg den heutigen Stand ohne die alte Zeile und sagt es', async () => {
    const { wrapper } = mount()
    await flushPromises()
    await pick(wrapper, 'init')
    const button = wrapper.get('[data-test="open-source"]')
    expect(button.text()).toBe('Heutigen Stand öffnen')
    await button.trigger('click')
    await flushPromises()
    expect(opened).toHaveBeenCalledWith(INIT, undefined)
  })

  // Wie Review A17 bei den Datenknoten: Ein gescheiterter Abruf ist keine fehlende Datei.
  it('nennt einen gescheiterten Abruf beim Öffnen als eigenes Wort, nicht als fehlende Datei', async () => {
    const { wrapper, api } = mount()
    await flushPromises()
    await pick(wrapper, 'server')
    api.explorer.existingFiles.mockRejectedValue(new Error('IPC'))
    await wrapper.get('[data-test="open-source"]').trigger('click')
    await flushPromises()
    expect(opened).not.toHaveBeenCalled()
    expect(wrapper.get('[data-test="report-evidence"] [role="status"]').text()).toBe('Stelle nicht geöffnet')
  })

  it('geht mit den Pfeiltasten durch die Tabelle und zeigt den Beleg der Zeile', async () => {
    const { wrapper } = mount()
    await flushPromises()
    await pick(wrapper, 'server')
    await wrapper.get('button[data-id="server"]').trigger('keydown', { key: 'ArrowDown' })
    await flushPromises()
    expect(document.activeElement).toBe(wrapper.get('button[data-id="init"]').element)
    expect(wrapper.get('[data-test="report-evidence"] strong').text()).toBe('Die Initialisierung prüft die Serverliste')
  })
})

describe('Bericht im Rahmen', () => {
  it('ist eine Informationsseite: Baustein ohne Vorschau, ohne Senden und ohne Ablehnen', async () => {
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
    api.answer(explorer.existingFiles, (entries) => entries.map(() => null))
    const { wrapper } = mountWithApp(InteractionFrame, { props: { item: itemOf() }, attach: true, api })
    await flushPromises()
    expect(wrapper.find('[data-test="report"]').exists()).toBe(true)
    expect(wrapper.find('[data-test="send"]').exists()).toBe(false)
    expect(wrapper.find('[data-test="recipient"]').exists()).toBe(false)
    expect(wrapper.findAll('button').some((button) => button.text() === 'Ablehnen')).toBe(false)
  })
})
