import { flushPromises } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'
import { mountWithApp } from '@tests/unit/mount'
import { createFakeApi } from '@tests/unit/fake-api'
import WorkflowsView from '@src/renderer/src/components/workflows/WorkflowsView.vue'
import { useViewStore } from '@src/renderer/src/stores/view'
import { workflows } from '@src/shared/contract/workflows'
import { providers } from '@src/shared/contract/providers'
import { targets as providerTargets } from '@src/shared/provider-settings'
import { workflowPreview } from '@src/shared/workflows/preview'
import type { SkillInstallState, SkillStatus } from '@src/shared/workflows/skill'

const definition = { id: 'review', name: 'Review', nodes: [], flows: [], lanes: [] }
const published = (file: string, version: string) => ({
  file,
  revision: '1',
  metadata: { targetNamespace: 'urn:test' },
  definition: { ...definition, version }
})
const docs = [published('a.published.bpmn', 'v1'), published('b.published.bpmn', 'v2')]
const status = (claude: SkillInstallState, agents: SkillInstallState): SkillStatus => ({
  name: 'review',
  targets: (['claude', 'agents'] as const).map((target, index) => ({
    target,
    folder: 'review',
    status: index ? agents : claude,
    token: 't',
    removeToken: 'r',
    changes: [],
    removes: [],
    rename: null,
    errors: [],
    hints: [],
    language: null,
    unchanged: false,
    lost: null
  }))
})

/** Die Bibliothek mit zwei Fassungen; der Stand des Skills lässt sich zwischen zwei Lesungen ändern. */
async function library(first: SkillStatus) {
  const api = createFakeApi()
  let read = first
  api.answer(workflows.list, () => ({
    items: docs.map(({ file, revision, definition: d }) => ({
      file,
      revision,
      id: d.id,
      name: d.name,
      version: d.version,
      archived: false,
      preview: workflowPreview(d)
    })),
    problems: []
  }))
  api.answer(workflows.open, ({ file }) => docs.find((doc) => doc.file === file) ?? { reason: 'missing', entry: file })
  api.answer(workflows.skillState, () => read)
  api.answer(providers.targets, () => [providerTargets.background, providerTargets.direct])
  const { wrapper } = mountWithApp(WorkflowsView, {
    props: { environmentPath: '/eins' },
    attach: true,
    api,
    stubs: { WorkflowCanvas: true }
  })
  await useViewStore().navigate({ type: 'workflows' })
  await flushPromises()
  const card = (version: string) =>
    wrapper.findAll('.entry').find((e) => e.text().includes('Veröffentlicht · ' + version))!
  return { wrapper, api, card, next: (s: SkillStatus) => (read = s) }
}

describe('Zeile des Skills in der Bibliothek (workflows/32, S4, S15)', () => {
  it('zählt ein leeres Ziel eines verbundenen Anbieters mit, hebt es hervor und nennt jedes Ziel im Namen der Zeile', async () => {
    const { wrapper, card } = await library(status({ state: 'current' }, { state: 'missing' }))
    const word = card('v2').get('.skill')
    expect(word.text()).toBe('Skill · aktuell · 1 von 2')
    expect(word.classes()).toContain('marked')
    expect(word.attributes('title')).toBe('.claude/skills/ · aktuell, .agents/skills/ · nicht eingerichtet')
    expect(card('v2').get('.entry-open .visually-hidden').text()).toBe(word.attributes('title'))
    expect(card('v1').find('.skill').exists()).toBe(false)
    wrapper.unmount()
  })

  it('nennt beim veralteten Skill die installierte Fassung und hebt das Wort hervor', async () => {
    const outdated = { state: 'outdated', installed: 'v1' } as const
    const { wrapper, card } = await library(status(outdated, outdated))
    expect(card('v2').get('.skill').text()).toBe('Skill · veraltet · v1')
    expect(card('v2').get('.skill').classes()).toContain('marked')
    wrapper.unmount()
  })

  it('liest die Zeilen neu, wenn das Fenster den Fokus zurückbekommt', async () => {
    const { wrapper, card, next } = await library(status({ state: 'current' }, { state: 'missing' }))
    next(status({ state: 'modified', reason: 'edited' }, { state: 'current' }))
    window.dispatchEvent(new Event('focus'))
    await flushPromises()
    expect(card('v2').get('.skill').text()).toBe('Skill · abweichend')
    wrapper.unmount()
  })

  it('liest die Zeilen mit „Aktualisieren“ der Bibliothek neu', async () => {
    const { wrapper, card, next } = await library(status({ state: 'current' }, { state: 'missing' }))
    next(status({ state: 'current' }, { state: 'current' }))
    const refresh = wrapper.findAll('button').find((button) => button.text() === 'Aktualisieren')!
    await refresh.trigger('click')
    await flushPromises()
    expect(card('v2').get('.skill').text()).toBe('Skill · aktuell')
    expect(card('v2').get('.skill').classes()).not.toContain('marked')
    wrapper.unmount()
  })

  it('das Menü nennt die Fassung unter dem Namen', async () => {
    const { wrapper, card } = await library(status({ state: 'missing' }, { state: 'missing' }))
    await card('v2').get('.more').trigger('click')
    await flushPromises()
    expect(wrapper.get('dialog .subtitle').text()).toBe('Veröffentlicht · v2')
    wrapper.unmount()
  })
})
