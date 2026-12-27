import { flushPromises } from '@vue/test-utils'
import { afterEach, describe, expect, it } from 'vitest'
import StudioNotesColumn from '@src/renderer/src/components/studio/StudioNotesColumn.vue'
import { useBrowserTabsStore } from '@src/renderer/src/stores/browser-tabs'
import { useStudioStore } from '@src/renderer/src/stores/studio'
import { useStudioHandoffsStore } from '@src/renderer/src/stores/studio-handoffs'
import { useStudioNotesStore } from '@src/renderer/src/stores/studio-notes'
import type { HandoffRecord } from '@src/shared/studio/handoff'
import type { HandoffView } from '@src/shared/studio/handoff-result'
import { emptyStudio } from '@src/shared/studio/model'
import { emptyNotes, type NoteEntry } from '@src/shared/studio/note'
import { sid } from '@tests/fakes/session-id'
import { mountWithApp } from '@tests/unit/mount'

let mounted: { unmount(): void } | undefined
afterEach(() => {
  mounted?.unmount()
  mounted = undefined
})

const proto = 'pr-01m9fh5nt0garhjtdh'
const handoff = 'ho-01m9j8wh4r6m9wcn36'
const first = 'an-01m9j631vryj1tbam6'
const second = 'an-01m9j6fccr5vx1ywcy'
const third = 'an-01m9j724zga7v0yajd'
const session = sid('3f2a9c1e-1b2c-4d5e-8f90-1234567890ab')

function note(id: string, fields: Partial<Extract<NoteEntry, { kind: 'editable' }>> = {}): NoteEntry {
  return {
    kind: 'editable',
    file: `${id}.md`,
    version: `v-${id}`,
    id,
    prototype: proto,
    createdAt: '2026-12-11T09:00:00Z',
    revision: 1,
    route: '/kunden',
    viewport: { width: 1440, height: 900 },
    review: 'open',
    comment: `Text ${id}`,
    ...fields
  }
}

const record = (extra: Partial<HandoffRecord> = {}): HandoffRecord => ({
  id: handoff,
  prototype: proto,
  session,
  notes: [first, second],
  state: 'sent',
  path: `.minimap/studio/handoffs/${handoff}.md`,
  where: 'window',
  updatedAt: '2026-12-12T10:00:00.000Z',
  ...extra
})

const file: HandoffView = {
  id: handoff,
  frozen: [
    { no: '01', note: first, revision: 2, comment: 'Gesendeter Text' },
    { no: '02', note: second, revision: 1, comment: 'Filter' }
  ],
  result: {
    notes: [
      { note: first, agent: { change: 'Beschriftung', files: 'clickdummy.html', check: 'im Browser', open: 'Icon' } }
    ]
  }
}

async function mountColumn(handoffs: HandoffRecord[], files: HandoffView[] = [file]) {
  const { wrapper, api } = mountWithApp(StudioNotesColumn, { attach: true })
  mounted = wrapper
  api.browser.restore.mockResolvedValue({ tabs: [], active: 0, draft: null })
  api.browser.openTab.mockResolvedValue({ documentEpoch: 1 })
  await useBrowserTabsStore().openTab(
    { kind: 'url', origin: 'http://localhost:5173', route: '/kunden' },
    { prototypeId: proto }
  )
  useStudioStore().snapshot = {
    ...emptyStudio(1),
    prototypes: [
      {
        kind: 'editable',
        file: `${proto}.json`,
        version: 'v',
        openNotes: 2,
        session,
        id: proto,
        name: 'Kundenliste',
        createdAt: '2026-12-11T09:00:00Z',
        source: null
      }
    ]
  }
  useStudioNotesStore().snapshot = {
    ...emptyNotes(1),
    notes: [
      note(first, { review: 'in-review', revision: 3 }),
      note(second, { review: 'in-review' }),
      note(third, { review: 'open', createdAt: '2026-12-11T10:00:00Z' })
    ]
  }
  const store = useStudioHandoffsStore()
  store.snapshot = { revision: 1, handoffs, files }
  await flushPromises()
  return { wrapper, store }
}

describe('Ergebnis an der Rückmeldung (design-studio/18, N3, N4, N11, C11)', () => {
  it('Zeile: „Zur Prüfung“ mit der Prüfung als Wort oder „Keine Agentennotiz“', async () => {
    const { wrapper } = await mountColumn([record({ reviewed: [first, second], outcome: 'done' })])
    const rows = wrapper.findAll('[data-note-row]')
    expect(rows[0]!.find('[data-review]').text()).toBe('zur Prüfung')
    expect(rows[0]!.find('[data-result-word]').text()).toBe('nicht geprüft')
    expect(rows[1]!.find('[data-result-word]').text()).toBe('Keine Agentennotiz')
  })

  it('Lauf unterbrochen oder unbekannt: bleibt „Zugewiesen“, der Ausgang als Wort', async () => {
    const { wrapper } = await mountColumn([record({ notes: [third], outcome: 'unknown' })])
    const row = wrapper.findAll('[data-note-row]')[2]!
    expect(row.find('[data-review]').text()).toBe('zugewiesen')
    expect(row.find('[data-result-word]').text()).toBe('Ergebnis unbekannt')
  })

  it('Agentennotiz an der Rückmeldung mit Prüfung als Wort; „Erledigen“ ist kein Primärknopf', async () => {
    const { wrapper } = await mountColumn([record({ reviewed: [first, second] })])
    await wrapper.findAll('[data-note-row]')[0]!.trigger('click')
    const agent = wrapper.find('[data-agent-note]')
    expect(agent.text()).toContain(`Agentennotiz · ${handoff}`)
    expect(agent.find('[data-field="change"]').text()).toBe('Änderung: Beschriftung')
    expect(agent.find('[data-field="open"]').text()).toBe('Offen: Icon')
    expect(agent.find('[data-agent-checked]').text()).toBe('nicht geprüft')
    const resolve = wrapper.findAll('[data-note-editor] button').find((button) => button.text() === 'Erledigen')
    expect(resolve?.classes()).not.toContain('primary')
  })

  it('mit Agentennotiz steht „Keine Agentennotiz“ nicht daneben', async () => {
    const { wrapper } = await mountColumn([record({ reviewed: [first, second] })])
    await wrapper.findAll('[data-note-row]')[0]!.trigger('click')
    expect(wrapper.find('[data-agent-note]').exists()).toBe(true)
    expect(wrapper.find('[data-agent-none]').exists()).toBe(false)
  })

  it('ohne Notiz: „Keine Agentennotiz“', async () => {
    const { wrapper } = await mountColumn([record({ reviewed: [first, second] })])
    await wrapper.findAll('[data-note-row]')[1]!.trigger('click')
    expect(wrapper.find('[data-agent-none]').text()).toBe('Keine Agentennotiz')
  })

  it('Auftragsdetail: gesendete Revision aus der eingefrorenen Kopie und ein Link zur aktuellen', async () => {
    const { wrapper } = await mountColumn([record()])
    await wrapper.find('[data-handoff-detail-toggle]').trigger('click')
    const items = wrapper.findAll('[data-handoff-item]')
    expect(items[0]!.text()).toContain('gesendet r2')
    expect(items[0]!.text()).toContain('Gesendeter Text')
    await items[0]!.find('[data-handoff-current]').trigger('click')
    expect(wrapper.find('[data-note-editor] h2').text()).toBe('Rückmeldung 01 bearbeiten')
  })

  it('Auftragsdetail: Weg des Ergebnisses und Abweisungen des Studio-Werkzeugs als Wort (design-studio/24)', async () => {
    const { wrapper } = await mountColumn([
      record({
        via: { kind: 'tool' },
        refusals: [
          { reason: 'replay', at: '2026-12-12T10:00:00.000Z' },
          { reason: 'outside-environment', at: '2026-12-12T10:01:00.000Z' }
        ]
      })
    ])
    await wrapper.find('[data-handoff-detail-toggle]').trigger('click')
    expect(wrapper.find('[data-handoff-way]').text()).toBe('Ergebnis über report_result')
    expect(wrapper.findAll('[data-handoff-refusals] li').map((item) => item.text())).toEqual([
      'abgewiesen: Token schon eingelöst',
      'abgewiesen: Datei außerhalb der Umgebung'
    ])
  })

  it('Dateiweg mit Grund (Q15, N15)', async () => {
    const { wrapper } = await mountColumn([record({ via: { kind: 'file', reason: 'not-studio-started' } })])
    await wrapper.find('[data-handoff-detail-toggle]').trigger('click')
    expect(wrapper.find('[data-handoff-way]').text()).toBe('Ergebnis über die Datei · nicht aus dem Studio gestartet')
    expect(wrapper.find('[data-handoff-refusals]').exists()).toBe(false)
  })
})
