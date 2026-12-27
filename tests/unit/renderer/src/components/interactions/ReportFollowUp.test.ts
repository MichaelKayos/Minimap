// Ticket 31: Im Baustein report gehören Auswahl und Anmerkung dem Befund. Ein Filterwechsel verliert keine; die Zahl
// nennt ausgeblendete gewählte Befunde, und die Vorschau bekommt alle gewählten, auch ausgeblendete. „Abbrechen“ fragt
// nichts mehr an; „Übernehmen“ schickt genau die gezeigte Auswahl. Der Vergleich nennt Zustände und Prüfumfang als Wort.
import { flushPromises } from '@vue/test-utils'
import report from '@fixtures/agent-driven-interactions/quick/report.json'
import { afterEach, describe, expect, it, vi } from 'vitest'
import ReportBlock from '@src/renderer/src/components/interactions/ReportBlock.vue'
import { entryPath, type EntryPath } from '@src/shared/brands'
import { explorer } from '@src/shared/contract/explorer'
import { interactionReport } from '@src/shared/contract/interaction-report'
import { interactions } from '@src/shared/contract/interactions'
import { frameItemOf, type FrameItem } from '@src/shared/interactions/frame'
import { openInteraction, readCreateRequest } from '@src/shared/interactions/interaction'
import { createFakeApi } from '@tests/unit/fake-api'
import { mountWithApp } from '@tests/unit/mount'
import { iid, ok, owner } from '@tests/unit/shared/interactions/interactions.testutil'

const TICKET = '.scratch/mcp/issues/62-folgeauftrag.md'
const content = { ...report.example.content, ticket: TICKET }
const itemOf = (): FrameItem =>
  frameItemOf(openInteraction(iid('i30'), owner, ok(readCreateRequest({ ...report.example, content }))))!

const preview = {
  kind: 'ticket' as const,
  path: TICKET,
  version: 1,
  fileVersion: null,
  diff: { binary: false, hunks: [] },
  adopted: false
}

afterEach(() => vi.restoreAllMocks())

function mount() {
  const api = createFakeApi()
  api.answer(explorer.existingFiles, (entries) => entries.map((entry): EntryPath | null => entryPath(entry)))
  api.answer(interactions.versions, () => [
    { version: 2, savedAt: 2, current: true },
    { version: 1, savedAt: 1, current: false }
  ])
  api.interactionReport.ticketPreview.mockResolvedValue(preview)
  api.interactionReport.ticket.mockResolvedValue({ written: true, eventId: 'e1' })
  return mountWithApp(ReportBlock, { props: { item: itemOf() }, attach: true, api })
}

type Wrapper = ReturnType<typeof mount>['wrapper']
const filter = async (wrapper: Wrapper, name: string) => {
  await wrapper.get(`[data-test="filter-${name}"]`).trigger('click')
  await flushPromises()
}
const count = (wrapper: Wrapper) => wrapper.get('[data-test="picked-count"]').text()

describe('Folgeauftrag im Baustein report', () => {
  it('behält Auswahl und Anmerkung über Filterwechsel und zählt ausgeblendete gewählte Befunde', async () => {
    const { wrapper } = mount()
    await flushPromises()
    expect(count(wrapper)).toBe('Kein Befund gewählt')
    await wrapper.get('[data-test="pick-return"]').setValue(true)
    await wrapper.get('[data-test="pick-server"]').setValue(true)
    await wrapper.get('button[data-id="return"]').trigger('click')
    await wrapper.get('[data-test="pick-note"]').setValue('Bitte zuerst')
    await wrapper.get('[data-test="pick-share"]').setValue(true)
    expect(count(wrapper)).toBe('2 gewählt')
    await filter(wrapper, 'evidenced')
    expect(wrapper.find('[data-test="pick-return"]').exists()).toBe(false)
    expect(count(wrapper)).toBe('2 gewählt · 1 ausgeblendet')
    await filter(wrapper, 'all')
    expect((wrapper.get('[data-test="pick-return"]').element as HTMLInputElement).checked).toBe(true)
    expect((wrapper.get('[data-test="pick-note"]').element as HTMLTextAreaElement).value).toBe('Bitte zuerst')
  })

  it('die Vorschau bekommt auch ausgeblendete gewählte Befunde; Abbrechen fragt nichts mehr an', async () => {
    const { wrapper, api } = mount()
    await flushPromises()
    await wrapper.get('[data-test="pick-return"]').setValue(true)
    await wrapper.get('[data-test="pick-server"]').setValue(true)
    await filter(wrapper, 'evidenced')
    await wrapper.get('[data-test="ticket-review"]').trigger('click')
    await flushPromises()
    const asked = api.interactionReport.ticketPreview.mock.calls[0]![0]
    expect(asked).toMatchObject({ interactionId: 'i30', version: 1, picks: [{ id: 'server' }, { id: 'return' }] })
    expect(wrapper.get('[data-test="ticket-version"]').text()).toBe('Aus Version 1 · Neue Datei')
    expect(wrapper.get('[data-test="ticket-recipient"]').text()).toMatch(/^An /)
    await wrapper.get('[data-test="ticket-cancel"]').trigger('click')
    await flushPromises()
    expect(api.interactionReport.ticket).not.toHaveBeenCalled()
    expect(wrapper.find('[data-test="ticket-confirm"]').exists()).toBe(false)
  })

  it('Übernehmen schickt genau die gezeigte Auswahl mit derselben eventId und nennt den Stand als Wort', async () => {
    const { wrapper, api } = mount()
    await flushPromises()
    await wrapper.get('[data-test="pick-server"]').setValue(true)
    await wrapper.get('[data-test="ticket-review"]').trigger('click')
    await flushPromises()
    await wrapper.get('[data-test="ticket-confirm"]').trigger('click')
    await flushPromises()
    const shown = api.interactionReport.ticketPreview.mock.calls[0]![0]
    expect(api.interactionReport.ticket).toHaveBeenCalledWith({ ...shown, fileVersion: null })
    expect(wrapper.get('[data-test="ticket-status"]').text()).toBe('Übernommen')
  })

  it('eine geänderte Auswahl schließt die offene Vorschau: bestätigt wird nur, was zu sehen war', async () => {
    const { wrapper } = mount()
    await flushPromises()
    await wrapper.get('[data-test="pick-server"]').setValue(true)
    await wrapper.get('[data-test="ticket-review"]').trigger('click')
    await flushPromises()
    expect(wrapper.find('[data-test="ticket-confirm"]').exists()).toBe(true)
    await wrapper.get('[data-test="pick-init"]').setValue(true)
    await flushPromises()
    expect(wrapper.find('[data-test="ticket-confirm"]').exists()).toBe(false)
  })

  // Ticket 17, Kriterium 4: Ein neuer Berichtsstand behält die Auswahl je Befund; die Vorschau gehört ihrer Fassung.
  it('eine neue Fassung behält Auswahl und Anmerkung je Befund, schließt die alte Vorschau und fragt mit der neuen', async () => {
    const { wrapper, api } = mount()
    api.interactionReport.ticketPreview.mockImplementation(async (input) => ({ ...preview, version: input.version }))
    await flushPromises()
    await wrapper.get('[data-test="pick-server"]').setValue(true)
    await wrapper.get('[data-test="pick-init"]').setValue(true)
    await wrapper.get('[data-test="pick-return"]').setValue(true)
    await wrapper.get('button[data-id="server"]').trigger('click')
    await wrapper.get('[data-test="pick-note"]').setValue('Bitte zuerst')
    await wrapper.get('[data-test="pick-share"]').setValue(true)
    await wrapper.get('[data-test="ticket-review"]').trigger('click')
    await flushPromises()
    expect(wrapper.get('[data-test="ticket-version"]').text()).toBe('Aus Version 1 · Neue Datei')
    const first = itemOf()
    const findings = first.report!.findings.filter((finding) => finding.id !== 'return')
    await wrapper.setProps({ item: { ...first, version: 2, report: { ...first.report!, revision: 'r2', findings } } })
    await flushPromises()
    // Die Vorschau der Fassung 1 lässt sich nicht mehr bestätigen.
    expect(wrapper.find('[data-test="ticket-confirm"]').exists()).toBe(false)
    expect(api.interactionReport.ticket).not.toHaveBeenCalled()
    expect(count(wrapper)).toBe('2 gewählt')
    expect(wrapper.get<HTMLInputElement>('[data-test="pick-server"]').element.checked).toBe(true)
    expect(wrapper.get<HTMLInputElement>('[data-test="pick-init"]').element.checked).toBe(true)
    await wrapper.get('button[data-id="server"]').trigger('click')
    expect(wrapper.get<HTMLTextAreaElement>('[data-test="pick-note"]').element.value).toBe('Bitte zuerst')
    await wrapper.get('[data-test="ticket-review"]').trigger('click')
    await flushPromises()
    expect(api.interactionReport.ticketPreview.mock.lastCall![0]).toMatchObject({
      interactionId: 'i30',
      version: 2,
      picks: [{ id: 'server', note: 'Bitte zuerst' }, { id: 'init' }]
    })
    expect(wrapper.get('[data-test="ticket-version"]').text()).toBe('Aus Version 2 · Neue Datei')
  })

  // Zeigt ein anderes Fenster den Bericht, sind Prüfen und Übernehmen hier gesperrt.
  it('zeigt ein anderes Fenster den Bericht, lassen sich Entwurf und Übernehmen hier nicht auslösen', async () => {
    const { wrapper, api } = mount()
    await flushPromises()
    await wrapper.get('[data-test="pick-server"]').setValue(true)
    await wrapper.get('[data-test="ticket-review"]').trigger('click')
    await flushPromises()
    await wrapper.setProps({ item: { ...itemOf(), shownHere: false } })
    await flushPromises()
    expect(wrapper.get<HTMLButtonElement>('[data-test="ticket-confirm"]').element.disabled).toBe(true)
    await wrapper.get('[data-test="ticket-cancel"]').trigger('click')
    await flushPromises()
    expect(wrapper.get<HTMLButtonElement>('[data-test="ticket-review"]').element.disabled).toBe(true)
    expect(api.interactionReport.ticket).not.toHaveBeenCalled()
  })

  it('ein geänderter Stand der Datei steht als Wort da und zeigt die Vorschau neu', async () => {
    const { wrapper, api } = mount()
    api.interactionReport.ticket.mockResolvedValue({ reason: 'conflict', path: '/fileVersion' })
    await flushPromises()
    await wrapper.get('[data-test="pick-server"]').setValue(true)
    await wrapper.get('[data-test="ticket-review"]').trigger('click')
    await flushPromises()
    await wrapper.get('[data-test="ticket-confirm"]').trigger('click')
    await flushPromises()
    expect(wrapper.get('[data-test="ticket-problem"]').text()).toBe('Datei geändert, Vorschau neu berechnet')
    expect(api.interactionReport.ticketPreview).toHaveBeenCalledTimes(2)
  })
})

describe('Vergleich im Baustein report', () => {
  it('nennt je Zustand die Befunde und den verschiedenen Prüfumfang als Wort', async () => {
    const { wrapper, api } = mount()
    api.answer(interactionReport.compare, () => ({
      comparison: {
        earlier: { version: 1, revision: 'r1' },
        later: { version: 2, revision: 'r2' },
        findings: [
          { id: 'n', state: 'new', finding: { id: 'n', text: 'Neu', unverified: true } },
          { id: 'f', state: 'fixed', finding: { id: 'f', text: 'Weg', source: 'src/f.ts' }, check: 'start' },
          { id: 's', state: 'not_rechecked', finding: { id: 's', text: 'Still', source: 'src/s.ts' } }
        ],
        scope: {
          earlierOnly: [{ id: 'old', requirement: 'Alte Anforderung' }],
          laterOnly: [],
          ranEarlierOnly: [],
          ranLaterOnly: []
        },
        sameScope: false
      }
    }))
    await flushPromises()
    await wrapper.get('[data-test="compare-version"]').setValue('1')
    await flushPromises()
    expect(api.interactionReport.compare).toHaveBeenCalledWith({ interactionId: 'i30', version: 1 })
    expect(wrapper.get('[data-test="compare-states"]').text()).toBe('r1 → r2')
    expect(wrapper.get('[data-test="compare-new"]').text()).toContain('Neu · 1')
    expect(wrapper.get('[data-test="compare-fixed"]').text()).toContain('Belegt durch start')
    expect(wrapper.get('[data-test="compare-not_rechecked"]').text()).toContain('Nicht erneut geprüft')
    expect(wrapper.get('[data-test="compare-scope"]').text()).toContain('Nur im früheren Stand geprüft')
    expect(wrapper.get('[data-test="compare-scope"]').text()).toContain('Alte Anforderung')
  })

  // Review A14: Ein gescheiterter Vergleich gilt nicht für die nächste Fassung.
  it('eine neue Fassung nimmt die Meldung eines gescheiterten Vergleichs weg', async () => {
    const { wrapper, api } = mount()
    api.answer(interactionReport.compare, () => ({ reason: 'invalid_input' as const, path: '/version' }))
    await flushPromises()
    await wrapper.get('[data-test="compare-version"]').setValue('1')
    await flushPromises()
    expect(wrapper.find('[data-test="report-compare"] [role="alert"]').exists()).toBe(true)
    await wrapper.setProps({ item: { ...itemOf(), version: 3 } })
    await flushPromises()
    expect(wrapper.find('[data-test="report-compare"]').exists()).toBe(true)
    expect(wrapper.find('[data-test="report-compare"] [role="alert"]').exists()).toBe(false)
  })
})
