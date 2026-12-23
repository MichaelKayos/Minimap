import { afterEach, beforeAll, expect, it, vi } from 'vitest'
import { flushPromises } from '@vue/test-utils'
import StudioPanel from '@src/renderer/src/components/studio/StudioPanel.vue'
import { useEnvironmentStore } from '@src/renderer/src/stores/environment'
import { contract } from '@src/shared/contract'
import type { ResearchNote, ResearchResult } from '@src/shared/contract/research-pool'
import { mountWithApp } from '@tests/unit/mount'
import { preloadStudioTabs } from '@tests/support/studio-tabs'

// Die Reiter der Assistenten laden erst beim Zeigen (erweiterungen/31).
beforeAll(preloadStudioTabs)

const note: ResearchNote = {
  id: '00000000-0000-4000-8000-000000000001',
  createdAt: '2026-12-15T00:00:00.000Z',
  kind: 'observation',
  source: 'F-31',
  text: '  Erste Zeile\n\n' + 'Eine lange Aussage. '.repeat(60)
}
const first = { name: 'A', path: '/A' }
const second = { name: 'B', path: '/B' }

let mounted: { unmount(): void }
afterEach(() => mounted.unmount())

function setup() {
  const { wrapper, api } = mountWithApp(StudioPanel, { attach: true })
  mounted = wrapper
  const env = useEnvironmentStore()
  env.environment = first
  api.answer(contract.researchPool.list, () => ({ notes: [] }))
  api.answer(contract.personas.list, () => ({ items: [], problems: [] }))
  const field = (name: string) => wrapper.get<HTMLInputElement>('[data-research-' + name + ']')
  async function click(name: string) {
    // Einstieg und Research-Pool sind Reiter der Assistenten und laden erst beim Zeigen (erweiterungen/31).
    await vi.waitFor(() => field(name))
    await field(name).trigger('click')
    await flushPromises()
  }
  async function fill() {
    await click('open')
    await click('new')
    await field('kind').setValue(note.kind)
    await field('source').setValue(note.source)
    await field('text').setValue(note.text)
  }
  return { wrapper, api, env, field, click, fill }
}

it('öffnet erst auf Wunsch, sperrt leere Pflichtfelder und verwirft beim Abbrechen die Eingabe', async () => {
  const { wrapper, api, field, click } = setup()
  expect(api.researchPool.list).not.toHaveBeenCalled()
  await click('open')
  expect(api.researchPool.list).toHaveBeenCalledExactlyOnceWith({ environment: first.path })
  await vi.waitFor(() => field('new'))
  expect(wrapper.text()).toContain('Noch keine Notizen')
  await click('new')
  expect(document.activeElement).toBe(field('kind').element)
  await field('source').setValue('  ')
  await field('text').setValue('Beispiel')
  expect(field('save').element.disabled).toBe(true)
  await wrapper.get('form').trigger('submit')
  await field('source').setValue('Quelle')
  await field('text').setValue('\n ')
  expect(field('save').element.disabled).toBe(true)
  await click('cancel')
  await click('new')
  expect(field('source').element.value).toBe('')
  expect(api.researchPool.create).not.toHaveBeenCalled()
})

it('erhält nach Schreibfehlern den Wortlaut und öffnet die neue Notiz nach dem zweiten Versuch', async () => {
  const { field, click, api, fill } = setup()
  api.researchPool.create.mockRejectedValueOnce(new Error()).mockResolvedValueOnce({ notes: [note] })
  await fill()
  await click('save')
  expect(field('error').text()).toContain('Speichern')
  expect(field('text').element.value).toBe(note.text)
  await click('save')
  expect(api.researchPool.create).toHaveBeenLastCalledWith({
    environment: first.path,
    kind: note.kind,
    source: note.source,
    text: note.text
  })
  expect(field('detail').element.textContent).toContain(note.text)
  expect(field('detail').text()).toContain('Beobachtung')
  expect(field('detail').text()).toContain(note.source)
  expect(field('detail').attributes('data-research-detail')).toBe(note.id)
  await click('list')
  expect(document.activeElement).toBe(field('note').element)
  await click('back')
  expect(document.activeElement).toBe(field('open').element)
})

it('zeigt gleichlautende Notizen auch ohne Persona einzeln und öffnet die gewählte Kennung', async () => {
  const { wrapper, field, click, api } = setup()
  const other = { ...note, id: '00000000-0000-4000-8000-000000000002' }
  api.answer(contract.researchPool.list, () => ({ notes: [other, note] }))
  await click('open')
  await field('filter').setValue('unassigned')
  const rows = wrapper.findAll('[data-research-note]')
  expect(rows).toHaveLength(2)
  await rows[1]!.trigger('click')
  expect(field('detail').text()).toContain(note.id)
  expect(field('detail').element.textContent).toContain(note.text)
  await click('list')
  expect(field('filter').element.value).toBe('unassigned')
})

it('lässt bei beschädigten Daten nur erneutes Lesen zu', async () => {
  const { wrapper, field, click, api } = setup()
  api.researchPool.list.mockResolvedValueOnce({ reason: 'corrupt' })
  await click('open')
  expect(field('error').text()).toContain('beschädigt')
  expect(wrapper.find('[data-research-new]').exists()).toBe(false)
  await click('retry')
  expect(field('new').text()).toBe('Notiz anlegen')
})

it.each(['list', 'create'] as const)(
  'ignoriert verspätete Antwort auf %s auch nach Rückkehr in den Ordner',
  async (method) => {
    const { wrapper, field, click, api, env, fill } = setup()
    let resolve!: (value: ResearchResult) => void
    const promise = new Promise<ResearchResult>((finish) => {
      resolve = finish
    })
    api.researchPool[method].mockImplementationOnce(() => promise)
    if (method === 'list') await click('open')
    else {
      await fill()
      await click('save')
      expect(field('save').element.disabled).toBe(true)
    }
    env.environment = second
    await flushPromises()
    expect(api.researchPool.list).toHaveBeenLastCalledWith({ environment: second.path })
    expect(wrapper.find('[data-research-text]').exists()).toBe(false)
    env.environment = first
    resolve({ notes: [note] })
    await flushPromises()
    expect(wrapper.text()).not.toContain(note.source)
    expect(field('new').text()).toBe('Notiz anlegen')
  }
)

it('filtert nach stabiler Kennung, erhält fehlende Verweise und zeigt bei Schreibfehlern die alte Zuordnung', async () => {
  const { wrapper, api, field, click } = setup()
  const id = '00000000-0000-4000-8000-000000000003'
  const profile = { id, name: 'Mira', role: 'Lager', goal: 'Zählen', conditions: 'Lärm' }
  const missing = '00000000-0000-4000-8000-000000000004'
  const linked = { ...note, personaIds: [id, missing] }
  api.answer(contract.personas.list, () => ({ items: [{ profile, version: 'v1' }], problems: [] }))
  api.answer(contract.researchPool.list, () => ({ notes: [linked] }))
  await click('open')
  await field('filter').setValue('unassigned')
  expect(wrapper.find('[data-research-note]').exists()).toBe(false)
  await field('filter').setValue(id)
  await click('note')
  const ref = () => wrapper.get<HTMLInputElement>('[data-research-persona="' + missing + '"]')
  expect(wrapper.text()).toContain('Profil fehlt')
  api.researchPool.link
    .mockResolvedValueOnce({ reason: 'failed' })
    .mockResolvedValueOnce({ notes: [{ ...note, personaIds: [id] }] })
  await ref().trigger('click')
  await flushPromises()
  expect(wrapper.get('[role=alert]').text()).toContain('Speichern')
  expect(ref().element.checked).toBe(true)
  await ref().trigger('click')
  await flushPromises()
  expect(wrapper.text()).not.toContain('Profil fehlt')
  expect(field('persona').element.checked).toBe(true)
})
