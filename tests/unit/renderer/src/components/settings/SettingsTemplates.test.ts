/**
 * Abschnitt „Workflow › Vorlagen“ mit der gemeinsamen Reiterleiste (cli-aufrufe/38, Q38, Q40): Vorlagen · Prompt-Texte ·
 * Variablen als `.segmented` mit `role="tablist"`, „Prompt-Texte“ aus Ticket 25 (hier eine Attrappe); im Kopf der Seite
 * „Dieser Rechner“ nur für „Prompt-Texte“; `KeepAlive` hält Auswahl und Entwurf; ein Ziel `variable-<id>` wechselt auf „Variablen“ und springt zur Zeile, aus
 * einem anderen Abschnitt wie aus dem Verweis unter dem Prompt.
 */
import { flushPromises } from '@vue/test-utils'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { createFakeApi } from '@tests/unit/fake-api'
import { mountWithApp } from '@tests/unit/mount'
import { ticket } from '@tests/unit/builders'
import { absolutePath } from '@src/shared/brands'
import { contract } from '@src/shared/contract'
import { useEnvironmentStore } from '@src/renderer/src/stores/environment'
import { useSettingsPageStore } from '@src/renderer/src/stores/settings-page'
import SettingsPage from '@src/renderer/src/components/settings/SettingsPage.vue'
import SettingsTemplates from '@src/renderer/src/components/settings/SettingsTemplates.vue'
import { seedWorkflow, templateFile } from '../workflow/test-support'

// Den Reiter selbst prüft PromptTextsTab.test.ts; hier zählt, dass er an seinem Platz steht.
vi.mock('@src/renderer/src/components/workflow/PromptTextsTab.vue', async () => {
  const { defineComponent, h } = await import('vue')
  return {
    __esModule: true,
    default: defineComponent({ render: () => h('p', { class: 'prompt-texts-probe' }, 'Probe') })
  }
})

let mounted: { unmount(): void } | undefined
afterEach(() => {
  mounted?.unmount()
  mounted = undefined
})

const settled = async (): Promise<void> => {
  await flushPromises()
  await vi.dynamicImportSettled()
  await flushPromises()
}

const lists = {
  repo: [
    templateFile('erste', { name: 'Erste', entries: ['ticket'], prompt: 'Lies {{datei}} auf {{branch}}.' }),
    templateFile('zweite', { name: 'Zweite', entries: ['ticket'], prompt: '{{tickets}} {{tiket}}' })
  ]
}
const selected = ticket({ path: '.scratch/alpha/issues/01-passwort.md', title: 'Passwort vergessen' })

function mountSection() {
  const { pinia, workflow } = seedWorkflow({ lists, snapshot: { tickets: [selected] } })
  workflow.ticketPath = selected.path
  const api = createFakeApi()
  api.answer(contract.templateVariables.example, () => ({
    environment: { name: 'nordlicht', path: '/beispiel/nordlicht' },
    date: '2026-12-22',
    git: { branch: 'feature/passwort', base: 'main' }
  }))
  const result = mountWithApp(SettingsTemplates, { pinia, attach: true, api })
  mounted = result.wrapper
  return result
}

const tabNames = (wrapper: ReturnType<typeof mountSection>['wrapper']) =>
  wrapper.findAll('[role="tab"]').map((tab) => [tab.text(), tab.attributes('aria-selected')])

describe('Reiterleiste in Workflow › Vorlagen (cli-aufrufe/38)', () => {
  it('Vorlagen · Prompt-Texte · Variablen als `.segmented` mit `role="tablist"`', async () => {
    const { wrapper } = mountSection()
    await settled()
    expect(wrapper.get('[role="tablist"]').classes()).toContain('segmented')
    expect(tabNames(wrapper)).toEqual([
      ['Vorlagen', 'true'],
      ['Prompt-Texte', 'false'],
      ['Variablen', 'false']
    ])
    expect(wrapper.find('.config-templates').exists()).toBe(true)
  })

  it('Pfeiltasten wechseln den Reiter und geben ihm den Fokus; der Katalog zeigt die Beispielwerte', async () => {
    const { wrapper } = mountSection()
    await settled()
    await wrapper.get('[role="tablist"]').trigger('keydown', { key: 'ArrowLeft' })
    await settled()
    expect(tabNames(wrapper)[2]).toEqual(['Variablen', 'true'])
    expect(document.activeElement?.getAttribute('data-tab')).toBe('variables')
    expect(wrapper.get('[data-setting="variable-branch"] .catalog-value').text()).toContain('feature/passwort')
    expect(wrapper.get('.catalog-source').text()).toContain('Ticket: Passwort vergessen')
    await wrapper.get('[role="tablist"]').trigger('keydown', { key: 'ArrowRight' })
    expect(tabNames(wrapper)[0]).toEqual(['Vorlagen', 'true'])
  })

  it('KeepAlive: Die gewählte Vorlage bleibt beim Wechsel des Reiters gewählt', async () => {
    const { wrapper } = mountSection()
    await settled()
    const second = wrapper.findAll('.template-item').find((item) => item.text().includes('Zweite'))!
    await second.trigger('click')
    await settled()
    await wrapper.get('[data-tab="variables"]').trigger('click')
    await wrapper.get('[data-tab="templates"]').trigger('click')
    await settled()
    const current = wrapper.findAll('.template-item').find((item) => item.attributes('aria-current') === 'true')
    expect(current?.text()).toContain('Zweite')
    expect(wrapper.findAll('.prompt-variables li').map((item) => item.text())).toEqual([
      '{{tickets}}gilt hier nicht',
      '{{tiket}}unbekannt'
    ])
  })

  it('„Prompt-Texte“ steht zwischen Vorlagen und Variablen und zeigt seinen Inhalt', async () => {
    const { wrapper } = mountSection()
    await settled()
    expect(tabNames(wrapper).map(([name]) => name)).toEqual(['Vorlagen', 'Prompt-Texte', 'Variablen'])
    await wrapper.get('[role="tablist"]').trigger('keydown', { key: 'ArrowRight' })
    await settled()
    expect(wrapper.find('.prompt-texts-probe').exists()).toBe(true)
  })
})

describe('Geltung im Kopf der Seite je Reiter (cli-aufrufe/25, Q39)', () => {
  it('„Vorlagen“ und „Variablen“ gelten für den Ordner, „Prompt-Texte“ für „Dieser Rechner“', async () => {
    const { pinia } = seedWorkflow({ lists })
    const { wrapper } = mountWithApp(SettingsPage, { pinia, attach: true })
    mounted = wrapper
    useEnvironmentStore().environment = { name: 'demo', path: absolutePath('/projekte/demo') }
    useSettingsPageStore().open('workflow-templates')
    await settled()
    const scope = () => wrapper.get('.settings-page-head .scope').text()
    expect(scope()).toBe('Dieser Ordner · demo')
    await wrapper.get('[data-tab="prompts"]').trigger('click')
    await settled()
    expect(scope()).toBe('Dieser Rechner')
    await wrapper.get('[data-tab="variables"]').trigger('click')
    await settled()
    expect(scope()).toBe('Dieser Ordner · demo')
  })
})

describe('Sprung zu einer Variable (Q23, Q40)', () => {
  async function settingsPage() {
    const { pinia, workflow } = seedWorkflow({ lists })
    workflow.ticketPath = undefined
    const result = mountWithApp(SettingsPage, { pinia, attach: true })
    mounted = result.wrapper
    useEnvironmentStore().environment = { name: 'demo', path: absolutePath('/projekte/demo') }
    useSettingsPageStore().open('general')
    await settled()
    return result
  }

  it('aus einem anderen Abschnitt: `page.open(…, "variable-branch")` zeigt „Variablen“ und markiert die Zeile', async () => {
    const { wrapper } = await settingsPage()
    const page = useSettingsPageStore()
    page.variableFilter.query = 'tiket'
    page.open('workflow-templates', 'variable-branch')
    await settled()
    expect(wrapper.get('[data-tab="variables"]').attributes('aria-selected')).toBe('true')
    await vi.waitFor(() => expect(wrapper.get('[data-setting="variable-branch"]').attributes('data-flash')).toBe(''))
  })

  it('aus dem Verweis unter dem Prompt: derselbe Weg, auch mit gesetztem Filter', async () => {
    const { wrapper } = await settingsPage()
    const page = useSettingsPageStore()
    page.open('workflow-templates')
    await settled()
    page.variableFilter.use = 'setup'
    await wrapper
      .findAll('.template-item')
      .find((item) => item.text().includes('Erste'))!
      .trigger('click')
    await settled()
    const link = wrapper.findAll('.prompt-variables button.link').find((one) => one.text() === '{{branch}}')!
    await link.trigger('click')
    await settled()
    expect(wrapper.get('[data-tab="variables"]').attributes('aria-selected')).toBe('true')
    await vi.waitFor(() => expect(wrapper.get('[data-setting="variable-branch"]').attributes('data-flash')).toBe(''))
    expect(page.variableFilter).toEqual({ query: '', use: '' })
  })
})
