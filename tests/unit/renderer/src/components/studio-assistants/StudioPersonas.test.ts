import { afterEach, beforeAll, expect, it, vi } from 'vitest'
import { flushPromises } from '@vue/test-utils'
import StudioPanel from '@src/renderer/src/components/studio/StudioPanel.vue'
import { useEnvironmentStore } from '@src/renderer/src/stores/environment'
import { contract } from '@src/shared/contract'
import { mountWithApp } from '@tests/unit/mount'
import { preloadStudioTabs } from '@tests/support/studio-tabs'

// Die Reiter der Assistenten laden erst beim Zeigen (erweiterungen/31).
beforeAll(preloadStudioTabs)

const profile = {
  id: 'c605ff90-37ae-4d33-b2c8-4086c984fe07',
  name: 'Mira',
  role: 'Lager',
  goal: 'Zählen',
  conditions: 'Lärm'
}
const item = { profile, version: 'v1' }
let mounted: { unmount(): void }
afterEach(() => mounted.unmount())

async function setup() {
  const { wrapper, api } = mountWithApp(StudioPanel, { attach: true })
  mounted = wrapper
  const env = useEnvironmentStore()
  env.environment = { path: '/A', name: 'A' }
  api.answer(contract.researchPool.list, () => ({ notes: [] }))
  api.answer(contract.personas.evidence, () => ({ versions: {} }))
  api.answer(contract.personas.local, ({ draft }) => ({ draft: draft ?? null }))
  api.answer(contract.personas.list, () => ({ items: [], problems: [] }))
  const field = (name: string) => wrapper.get<HTMLInputElement>('[data-persona-' + name + ']')
  async function click(name: string) {
    await field(name).trigger('click')
    await flushPromises()
  }
  // Einstieg und Research-Pool sind Reiter der Assistenten und laden erst beim Zeigen (erweiterungen/31).
  await vi.waitFor(() => wrapper.get('[data-research-open]'))
  await wrapper.get('[data-research-open]').trigger('click')
  await flushPromises()
  await vi.waitFor(() => wrapper.get('[data-research-back]'))
  return { env, api, wrapper, field, click }
}

it('erlaubt ein Profil ohne Notiz erst mit vollständigen Pflichtfeldern', async () => {
  const { api, click, field, wrapper } = await setup()
  await click('open')
  await click('new')
  await click('cancel')
  expect(api.personas.save).not.toHaveBeenCalled()
  await click('new')
  for (const key of ['name', 'role', 'goal'] as const) await field(key).setValue(profile[key])
  await field('conditions').setValue(' ')
  expect(field('save').element.disabled).toBe(true)
  await field('conditions').setValue(profile.conditions)
  api.answer(contract.personas.save, ({ profile: saved }) => ({ profile: saved, version: 'v1' }))
  await click('save')
  expect(wrapper.text()).toContain(profile.conditions)
  expect(api.personas.save).toHaveBeenCalledOnce()
  expect(api.researchPool.create).not.toHaveBeenCalled()
})

it('zeigt Defekte neben gültigen Profilen und schützt den Entwurf bei Konflikten', async () => {
  const { api, click, field, wrapper, env } = await setup()
  api.personas.list.mockResolvedValueOnce({ items: [item], problems: ['alt.json'] })
  await click('open')
  expect(wrapper.text()).toContain('alt.json')
  await click('row')
  await click('edit')
  await field('name').setValue('Jan')
  await field('rationale').setValue(' ')
  expect(field('save').element.disabled).toBe(true)
  await field('rationale').setValue('Test')
  api.personas.save.mockResolvedValueOnce({ reason: 'changed' })
  await click('save')
  expect(api.personas.save).toHaveBeenCalledWith({
    environment: '/A',
    profile: { ...profile, name: 'Jan' },
    version: 'v1',
    release: { origin: profile.id, assumption: '', confidence: 'open', rationale: 'Test' }
  })
  expect(field('name').element.value).toBe('Jan')
  expect(wrapper.get('[role=alert]').text()).toBeTruthy()
  env.environment = { path: '/B', name: 'B' }
  await flushPromises()
  expect(wrapper.text()).not.toContain('Mira')
  expect(wrapper.find('[data-persona-name]').exists()).toBe(false)
})

it('ignoriert verspätete Ergebnisse beim Ordnerwechsel', async () => {
  const { api, click, wrapper, env } = await setup()
  let finish!: () => void
  api.personas.list.mockImplementationOnce(
    () =>
      new Promise((resolve) => {
        finish = () => resolve({ items: [item], problems: [] })
      })
  )
  await click('open')
  env.environment = { path: '/B', name: 'B' }
  finish()
  await flushPromises()
  expect(wrapper.text()).not.toContain('Mira')
})

it('übernimmt die lokale Bewertung aus der Ausgangsversion und verwirft nur die Änderung', async () => {
  const { api, click, field, wrapper } = await setup()
  api.personas.list.mockResolvedValueOnce({ items: [item], problems: [] })
  const note = 'ad116cb8-f0b6-4048-a693-1213bedf74a2'
  const original = { links: { [note]: 'contradicts' as const }, assessment: 'Prüfen', experiment: 'Testidee' }
  api.personas.evidence.mockResolvedValueOnce({ versions: { [profile.id]: original } })
  await click('open')
  await click('row')
  expect(wrapper.text()).toContain('Quelle fehlt')
  await click('edit')
  expect(field('confidence').element.value).toBe('open')
  expect(field('relation').element.value).toBe('contradicts')
  await field('relation').setValue('')
  await flushPromises()
  expect(api.personas.local).toHaveBeenCalledWith(
    expect.objectContaining({ draft: expect.objectContaining({ evidence: { ...original, links: {} } }) })
  )
  await click('cancel')
  await click('edit')
  expect(field('relation').element.value).toBe('contradicts')
  expect(api.personas.save).not.toHaveBeenCalled()
})

it.each(['resume', 'replace'])('entscheidet vor dem Aufgreifen über den lokalen Entwurf (%s)', async (choice) => {
  const { api, click, field, wrapper } = await setup()
  const first = {
    id: profile.id,
    origin: null,
    profile,
    confidence: 'open' as const,
    rationale: '',
    assumption: 'Erste Annahme'
  }
  const second = {
    ...first,
    id: 'c605ff90-37ae-4d33-b2c8-4086c984fe08',
    origin: first.id,
    profile: { ...profile, name: 'Mira 2' },
    rationale: 'Test'
  }
  const evidence = { assessment: 'Lokal', experiment: '', links: {} }
  const draft = {
    profile: { ...profile, name: 'Eigene Änderung' },
    origin: second.id,
    confidence: second.confidence,
    rationale: 'Entwurf',
    assumption: 'Neu',
    version: 'v2',
    evidence
  }
  api.answer(contract.personas.list, () => ({
    items: [{ profile: second.profile, version: 'v2', history: [first, second] }],
    problems: []
  }))
  api.answer(contract.personas.evidence, () => ({ versions: { [first.id]: { ...evidence, assessment: 'Alt' } } }))
  api.answer(contract.personas.local, (q) => ({ draft: q.draft === undefined ? draft : q.draft }))
  await click('open')
  await click('row')
  await click('compare')
  await click('restore')
  expect(wrapper.find('[data-persona-name]').exists()).toBe(false)
  expect(api.personas.local).toHaveBeenCalledOnce()
  await click(choice)
  expect(field('name').element.value).toBe(choice === 'resume' ? draft.profile.name : profile.name)
  expect(api.personas.local).toHaveBeenLastCalledWith(
    expect.objectContaining({
      draft: expect.objectContaining({
        origin: choice === 'resume' ? second.id : first.id,
        evidence: expect.objectContaining({ assessment: choice === 'resume' ? 'Lokal' : 'Alt' })
      })
    })
  )
  expect(api.personas.save).not.toHaveBeenCalled()
})
