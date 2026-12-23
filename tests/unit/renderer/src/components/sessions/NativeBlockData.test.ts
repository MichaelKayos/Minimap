import data from '@fixtures/native-agent-sessions/data-pilot.json'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { parse } from 'valibot'
import { nextTick } from 'vue'
import { mountWithApp } from '@tests/unit/mount'
import NativeBlockData from '@src/renderer/src/components/sessions/NativeBlockData.vue'
import NativeTranscript from '@src/renderer/src/components/sessions/NativeTranscript.vue'
import { nativeBlock } from '@src/shared/sessions/native-blocks'
import type { NativeRow } from '@src/renderer/src/sessions/native-timeline'

vi.mock('@src/renderer/src/preview/renderer', () => ({
  createRenderer: () => ({ render: vi.fn(), close: vi.fn() })
}))

const read = (raw: unknown) => parse(nativeBlock, raw)
const mount = (raw: unknown = data.pilot) =>
  mountWithApp(NativeBlockData, { props: { block: read(raw) as never }, attach: true }).wrapper

afterEach(() => vi.restoreAllMocks())

describe('Datensicht im Verlauf', () => {
  it('zeigt Tabelle und Diagramm mit denselben Werten, Einheit und Herkunft', async () => {
    const wrapper = mount()
    expect(wrapper.findAll('thead th').map((cell) => cell.text())).toEqual([
      'Thema',
      'Anzahl (Meldungen)',
      'Aufgabe',
      'Beleg'
    ])
    expect(wrapper.findAll('tbody td.state').map((cell) => cell.text())).toEqual([
      'Zugeordnet',
      'Zugeordnet',
      'Ungeprüft',
      'Ungeprüft'
    ])
    expect(wrapper.findAll('tbody tr').map((row) => row.findAll('td')[0]!.text())).toEqual(['8', '5', '3', '2'])
    expect(wrapper.get('tbody tr:last-child').text()).toContain('Kein Wert')
    expect(wrapper.get('.origin').text()).toBe('Herkunft: pilot.csv · Revision c41a7e2')
    const chart = wrapper.findAll('[role="group"] button').find((button) => button.text() === 'Diagramm')!
    await chart.trigger('click')
    expect(chart.attributes('aria-pressed')).toBe('true')
    expect(wrapper.find('table').exists()).toBe(false)
    expect(wrapper.findAll('.bars button').map((button) => button.text())).toEqual([
      'Leere Felder8 MeldungenZugeordnet',
      'Datum5 MeldungenZugeordnet',
      'Tastatur3 MeldungenUngeprüft',
      'Export2 MeldungenUngeprüft'
    ])
    expect(wrapper.get('.origin').text()).toBe('Herkunft: pilot.csv · Revision c41a7e2')
  })

  it('sortiert über die Kopfzeile, und das Diagramm folgt derselben Reihenfolge', async () => {
    const wrapper = mount()
    const header = wrapper.findAll('thead th')[1]!
    await header.get('button').trigger('click')
    expect(header.attributes('aria-sort')).toBe('ascending')
    expect(wrapper.findAll('tbody th').map((cell) => cell.text())).toEqual([
      'Export',
      'Tastatur',
      'Datum',
      'Leere Felder'
    ])
    await header.get('button').trigger('click')
    expect(header.attributes('aria-sort')).toBe('descending')
    await wrapper.findAll('[role="group"] button')[1]!.trigger('click')
    expect(wrapper.findAll('.bars .label').map((label) => label.text())).toEqual([
      'Leere Felder',
      'Datum',
      'Tastatur',
      'Export'
    ])
  })

  it('führt von der Zeile zum Beleg und übernimmt ihn als Bezug in den Composer', async () => {
    const wrapper = mount()
    await wrapper.findAll('tbody th button')[0]!.trigger('click')
    await nextTick()
    const evidence = wrapper.get('.evidence')
    expect(document.activeElement).toBe(evidence.element)
    expect(evidence.text()).toContain('Quelle zugeordnet')
    expect(evidence.text()).toContain('pilot.csv')
    expect(evidence.text()).toContain('Zeilen 4–11')
    await evidence.get('button').trigger('click')
    const [quote] = wrapper.emitted('quote')![0] as [string]
    expect(quote.split('\n').slice(0, 3)).toEqual([
      'Rückmeldungen je Thema · Pilotwoche 1',
      'Thema: Leere Felder · Anzahl: 8 Meldungen · Aufgabe: Import prüfen',
      'Quelle: pilot.csv · Revision c41a7e2 · Zeilen 4–11 · Quelle zugeordnet'
    ])
  })

  it('kennzeichnet abweichende Revision und fehlende Quelle als ungeprüft', async () => {
    const wrapper = mount()
    await wrapper.findAll('tbody th button')[2]!.trigger('click')
    expect(wrapper.get('.evidence').text()).toContain('Ungeprüft · andere Revision')
    expect(wrapper.get('.evidence').text()).toContain('9b0d311')
    await wrapper.findAll('tbody th button')[3]!.trigger('click')
    expect(wrapper.get('.evidence').text()).toContain('Ungeprüft · Quelle fehlt')
    expect(wrapper.findAll('tbody th button')[3]!.attributes('aria-pressed')).toBe('true')
  })

  it('exportiert genau den angezeigten Umfang und nennt ihn vor dem Speichern', async () => {
    const blobs: Blob[] = []
    vi.spyOn(URL, 'createObjectURL').mockImplementation((blob) => {
      blobs.push(blob as Blob)
      return 'blob:csv'
    })
    const revoke = vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => {})
    const rows = Array.from({ length: 45 }, (_, index) => ({ rowId: 'r' + index, cells: ['T' + index, index] }))
    const wrapper = mount({ ...data.pilot, columns: data.pilot.columns.slice(0, 2), rows, chart: undefined })
    expect(wrapper.find('[role="group"]').exists()).toBe(false)
    expect(wrapper.get('.scope').text()).toBe('20 von 45 Zeilen · 2 Spalten')
    await wrapper.findAll('thead th button')[1]!.trigger('click')
    await wrapper.findAll('thead th button')[1]!.trigger('click')
    const exporting = wrapper.findAll('button').find((button) => button.text() === 'CSV exportieren')!
    await exporting.trigger('click')
    await nextTick()
    expect(exporting.attributes('aria-expanded')).toBe('true')
    const link = wrapper.get('a[download]')
    expect(document.activeElement).toBe(link.element)
    expect(link.attributes('href')).toBe('blob:csv')
    expect(link.attributes('download')).toBe('Rückmeldungen je Thema · Pilotwoche 1.csv')
    // Ein Byte-Order-Mark, damit Tabellenkalkulationen Umlaute als UTF-8 lesen.
    expect([...new Uint8Array(await blobs[0]!.arrayBuffer()).slice(0, 3)]).toEqual([0xef, 0xbb, 0xbf])
    const lines = (await blobs[0]!.text()).replace(/^\uFEFF/, '').split('\r\n')
    expect(lines).toHaveLength(21)
    expect(lines.slice(0, 3)).toEqual(['Thema,Anzahl (Meldungen)', 'T44,44', 'T43,43'])
    expect(lines.at(-1)).toBe('T25,25')
    expect(link.attributes('aria-describedby')).toBe(wrapper.get('.scope').attributes('id'))
    await wrapper
      .findAll('button')
      .find((button) => button.text() === 'Weitere Zeilen anzeigen')!
      .trigger('click')
    expect(wrapper.get('.scope').text()).toBe('40 von 45 Zeilen · 2 Spalten')
    expect(revoke).toHaveBeenCalledWith('blob:csv')
    expect(wrapper.find('a[download]').exists()).toBe(false)
    expect(document.activeElement).toBe(exporting.element)
  })

  it('gibt beim Abbrechen des Exports den Fokus an seinen Knopf zurück', async () => {
    vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:csv')
    vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => {})
    const wrapper = mount()
    const exporting = wrapper.findAll('button').find((button) => button.text() === 'CSV exportieren')!
    await exporting.trigger('click')
    await wrapper
      .findAll('.export button')
      .find((button) => button.text() === 'Abbrechen')!
      .trigger('click')
    expect(wrapper.find('a[download]').exists()).toBe(false)
    expect(document.activeElement).toBe(exporting.element)
  })
})

describe('Datensicht im Transkript', () => {
  it('kopiert einen Datenblock als Textalternative, nicht als zweiten Export', async () => {
    const writeText = vi.fn().mockResolvedValue({ ok: true })
    const row: NativeRow = {
      id: 'b1',
      kind: 'block',
      sessionId: '75cc9116-cc41-48df-a12e-8daf5cd164a1',
      runId: 'one',
      block: read(data.pilot)
    }
    const { wrapper } = mountWithApp(NativeTranscript, {
      props: { rows: [row], ready: true },
      api: { clipboard: { writeText } }
    })
    await wrapper.get('section.native-block > .tools button').trigger('click')
    expect(writeText).toHaveBeenCalledWith(data.pilot.alt)
  })

  it('reicht den Bezug als Zitat an den Composer weiter', async () => {
    const row: NativeRow = {
      id: 'b1',
      kind: 'block',
      sessionId: '75cc9116-cc41-48df-a12e-8daf5cd164a1',
      runId: 'one',
      block: read(data.pilot)
    }
    const { wrapper } = mountWithApp(NativeTranscript, { props: { rows: [row], ready: true } })
    expect(wrapper.get('section.native-block').attributes('aria-label')).toBe('Daten')
    await wrapper.findAll('tbody th button')[0]!.trigger('click')
    await wrapper.get('.evidence button').trigger('click')
    expect((wrapper.emitted('quote')![0] as [string])[0]).toContain('Leere Felder')
  })
})
