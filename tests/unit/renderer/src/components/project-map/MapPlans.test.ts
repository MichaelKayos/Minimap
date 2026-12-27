// Anforderungen, Gates und Wirkung in den Details eines Features (projektkarte/09).
import { flushPromises } from '@vue/test-utils'
import { expect, it, onTestFinished, vi } from 'vitest'
import { mountWithApp } from '@tests/unit/mount'
import { createFakeApi } from '@tests/unit/fake-api'
import ProjectMap from '@src/renderer/src/components/project-map/ProjectMap.vue'
import { useViewOpenStore } from '@src/renderer/src/stores/view-open'
import { projectMap } from '@src/shared/contract/project-map'
import type { FeaturePlan, MapData } from '@src/shared/project-map'

const PATH = '.scratch/alpha/specs/suche.md'
const TICKET = '.scratch/alpha/issues/01-suche.md'
const data = (): MapData => ({
  folded: {},
  nodes: [{ id: 'feature:alpha', path: 'alpha', stage: 'feature', title: 'Alpha', ideas: [] }]
})
const requirement = { sourced: true, dropped: false, tickets: [] }
const plan = (): FeaturePlan => ({
  path: PATH,
  title: 'Suche',
  requirements: [
    {
      ...requirement,
      id: 'A1',
      text: 'Findet nach Titel',
      priority: 'muss',
      tickets: [
        { path: TICKET, number: '01', title: 'Suche bauen', criteria: 3, proven: 1 },
        { path: 'x.md', number: '02', title: 'Leer', criteria: 0, proven: 0 }
      ]
    },
    { ...requirement, id: 'A2', text: 'Findet nach Text', sourced: false },
    { ...requirement, id: 'A3', text: 'Sucht im Netz', dropped: true }
  ],
  gates: [
    { id: 'G1', verdict: 'erfüllt', evidenced: true },
    { id: 'G2', verdict: 'offen', evidenced: false },
    { id: 'G3', verdict: '', evidenced: false },
    { id: 'G4', verdict: 'übersprungen', evidenced: false },
    { id: 'G5', verdict: 'vertagt', evidenced: true }
  ],
  outcome: { id: 'G11', verdict: 'teilweise', evidenced: false }
})

type Answer = { plans: FeaturePlan[] } | { reason: 'unavailable' }
async function setup(answer: () => Answer) {
  const api = createFakeApi()
  const plans = vi.fn(answer)
  api.answer(projectMap.show, data)
  api.answer(projectMap.hide, () => undefined)
  api.answer(projectMap.plans, plans)
  const { wrapper } = mountWithApp(ProjectMap, { api, props: {} })
  onTestFinished(() => wrapper.unmount())
  await flushPromises()
  await wrapper.get('[data-id="feature:alpha"]').trigger('click')
  await flushPromises()
  const texts = (selector: string) => wrapper.findAll(selector).map((item) => item.text())
  return { wrapper, api, plans, texts }
}

it('zeigt je Anforderung Rang, Tickets und belegte Kriterien und springt zur Datei', async () => {
  const { wrapper, plans } = await setup(() => ({ plans: [plan()] }))
  const show = vi.spyOn(useViewOpenStore(), 'showFile').mockResolvedValue(undefined as never)
  expect(plans).toHaveBeenCalledWith({ feature: 'alpha' })
  const row = wrapper.get('[data-requirement]')
  expect(row.text()).toContain('Findet nach Titel')
  expect(row.text()).toContain('muss')
  expect(row.text()).toContain('1 von 3 belegt')
  for (const button of row.findAll('button').slice(0, 2)) await button.trigger('click')
  await flushPromises()
  expect(show.mock.calls.map(([path]) => path)).toEqual([PATH, TICKET])
})

it('nennt Lücken der Anforderungen als Wort', async () => {
  const { texts } = await setup(() => ({ plans: [plan()] }))
  const [first, second, third] = texts('[data-requirement]')
  expect(first).toContain('keine Kriterien')
  expect(second).toContain('ohne Rang · ohne Quelle · kein Ticket')
  expect(third).toContain('gestrichen')
  expect(third).not.toContain('kein Ticket')
})

it('nennt den Stand jedes Gates und das Urteil zur Wirkung als Wort', async () => {
  const { texts } = await setup(() => ({ plans: [plan()] }))
  expect(texts('[data-gate] .word')).toEqual([
    'erfüllt',
    'offen',
    'ohne Urteil',
    'übersprungen · ohne Grund',
    'vertagt'
  ])
  expect(texts('[data-outcome]')).toEqual(['teilweise · ohne Beleg'])
})

it('sagt ohne Gates und ohne Urteil, dass sie fehlen', async () => {
  const { texts } = await setup(() => ({ plans: [{ ...plan(), gates: [], outcome: undefined }] }))
  expect(texts('.map-plan p')).toEqual(['keine eingetragen', 'ohne Urteil'])
})

it('lässt die Details ohne Plan mit Kennungen unverändert', async () => {
  const { wrapper } = await setup(() => ({ plans: [] }))
  expect(wrapper.find('.map-plan').exists()).toBe(false)
  expect(wrapper.get('.map-details').text()).toBe('FeatureAlphaerledigtÖffnenIm Studio öffnen')
})

it('liest nach einer Änderung neu und meldet unlesbare Pläne', async () => {
  let answer: Answer = { plans: [plan()] }
  const { wrapper, api } = await setup(() => answer)
  answer = { reason: 'unavailable' }
  api.emit('projectMap.snapshot', data())
  await flushPromises()
  expect(wrapper.find('.map-plan').exists()).toBe(false)
  expect(wrapper.get('.map-details [role="status"]').text()).toBe('Pläne nicht lesbar')
})
