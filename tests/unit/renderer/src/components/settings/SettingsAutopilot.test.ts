import { flushPromises } from '@vue/test-utils'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { DEFAULT_AUTOPILOT, type AutopilotConfig } from '@src/shared/autopilot/config'
import { contract } from '@src/shared/contract'
import { de } from '@src/shared/i18n/de'
import { cliCallMessages } from '@src/shared/i18n/cli-calls'
import { defaultConfig } from '@src/shared/workflow/config'
import type { SessionTemplate } from '@src/shared/workflow/templates'
import SettingsAutopilot from '@src/renderer/src/components/settings/SettingsAutopilot.vue'
import { SAVE_DELAY_MS } from '@src/renderer/src/composables/use-save-soon'
import { settingEntries } from '@src/renderer/src/settings/setting-entries'
import { useWorkflowStateStore } from '@src/renderer/src/stores/workflow-state'
import { useWorkflowTemplatesStore } from '@src/renderer/src/stores/workflow-templates'
import { createFakeApi } from '@tests/unit/fake-api'
import { mountWithApp } from '@tests/unit/mount'

// Nur die Frist ist unecht; `flushPromises` wartet weiter mit `setImmediate`.
beforeEach(() => vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] }))
afterEach(() => vi.useRealTimers())

const workflow = defaultConfig(
  { inbox: 'Inbox', clarify: 'Clarify', ready: 'Ready', build: 'Build', verify: 'Verify', closed: 'Closed' },
  'P',
  'F',
  'B'
)

/** Eine Repo-Vorlage, Standard für „Aufgabe“ des Autopiloten, mit diesem Ziel. */
const taskTemplate = (target: string): SessionTemplate => ({
  id: 'eigene',
  origin: 'repo',
  name: 'Eigene',
  description: '',
  entries: ['auto-ticket'],
  defaults: ['auto-ticket'],
  target,
  prompt: 'P'
})

async function mountSection(saved: AutopilotConfig = DEFAULT_AUTOPILOT) {
  const main = { config: saved }
  const api = createFakeApi()
  api.answer(contract.autopilot.config, () => main.config)
  api.answer(contract.autopilot.saveConfig, (next) => void (main.config = next))
  const mounted = mountWithApp(SettingsAutopilot, { api })
  useWorkflowStateStore().config = workflow
  await flushPromises()
  return { ...mounted, main }
}

/** Die Frist ablaufen lassen und die Antwort des Hauptprozesses abwarten. */
async function afterDelay(): Promise<void> {
  vi.advanceTimersByTime(SAVE_DELAY_MS)
  await flushPromises()
}

describe('Abschnitt Autopilot: Zeilen statt Dialog (app-rahmen/89)', () => {
  it('zeigt Abholen, Vorlagen und Session als Unterüberschriften, jedes Feld in einer Zeile', async () => {
    const { wrapper } = await mountSection()
    expect(wrapper.findAll('h2').map((one) => one.text())).toEqual(['Abholen', 'Vorlagen', 'Session'])
    const controls = wrapper.findAll('select, input')
    expect(controls.length).toBeGreaterThan(0)
    for (const control of controls) expect(control.element.closest('.settings-row-control')).not.toBeNull()
    expect(wrapper.findAll('.settings-row-label').map((one) => one.text())).toEqual([
      'Aus Spalte',
      'Gleichzeitig',
      'Zeitgrenze je Lauf',
      'Features',
      'Aufgabe',
      'Bug',
      'Anbieter',
      'Modell',
      'Aufwand (Effort)',
      'Berechtigungsmodus'
    ])
  })

  it('bleibt bei 1030 px in der Spalte: ohne Rahmen und feste Breiten des Dialogs, ohne Raster nebeneinander', async () => {
    // Der Clickdummy erbte die 720 px von `.autopilot-dialog` und ragte bei 1030 px aus der Spalte (Critique F4).
    const { wrapper } = await mountSection()
    for (const frame of ['.autopilot-dialog', '.form-dialog', '.config-sections', '.pair', '.triple', '.field'])
      expect(wrapper.find(frame).exists(), frame).toBe(false)
    expect(wrapper.element.querySelector('[style*="width"]')).toBeNull()
    expect(wrapper.findAll('.settings-row').length).toBe(10)
  })

  it('jeder Eintrag des Filters findet seine Zeile im Abschnitt', async () => {
    const { wrapper } = await mountSection()
    const rows = settingEntries({ ...de, ...cliCallMessages.de }).filter((entry) => entry.section === 'autopilot')
    expect(rows.length).toBeGreaterThan(5)
    for (const { setting } of rows) expect(wrapper.find(`[data-setting="${setting}"]`).exists(), setting).toBe(true)
  })

  it('ohne lesbare Konfiguration keine Felder, „Nicht geladen“ als Wort', async () => {
    const logged = vi.spyOn(console, 'error').mockImplementation(() => undefined)
    const api = createFakeApi()
    api.answer(contract.autopilot.config, () => Promise.reject(new Error('nicht lesbar')))
    const { wrapper } = mountWithApp(SettingsAutopilot, { api })
    await flushPromises()
    expect(wrapper.find('select').exists()).toBe(false)
    expect(wrapper.get('[role="status"]').text()).toBe('Nicht geladen')
    expect(api.autopilot.saveConfig).not.toHaveBeenCalled()
    expect(logged).toHaveBeenCalledOnce()
    logged.mockRestore()
  })
})

describe('Abschnitt Autopilot: sofort speichern (app-rahmen/89, Entscheidung 4)', () => {
  it('eine Änderung schreibt nach der Frist über apply, der Schalter bleibt, wie er gespeichert ist', async () => {
    const { wrapper, api, main } = await mountSection({ ...DEFAULT_AUTOPILOT, on: true })
    await wrapper.get('select.concurrency').setValue('2')
    await wrapper.get('select.permission-mode').setValue('read-only')
    await flushPromises()
    expect(api.autopilot.saveConfig).not.toHaveBeenCalled()
    await afterDelay()
    expect(api.autopilot.saveConfig).toHaveBeenCalledOnce()
    expect(main.config).toEqual({ ...DEFAULT_AUTOPILOT, on: true, concurrency: 2, profile: 'read-only' })
    expect(wrapper.find('[role="status"]').exists()).toBe(false)
  })

  it('schreibt eine geänderte Zeitgrenze nach der Frist, ohne „Übernehmen“ (laufgrenzen/05)', async () => {
    const { wrapper, main } = await mountSection()
    await wrapper.get('select.time-limit').setValue('60')
    await afterDelay()
    expect(main.config).toEqual({ ...DEFAULT_AUTOPILOT, timeLimit: 60 })
  })

  it('wer den Abschnitt verlässt, schreibt eine wartende Änderung sofort', async () => {
    const { wrapper, main } = await mountSection()
    await wrapper.get('select.concurrency').setValue('4')
    wrapper.unmount()
    await flushPromises()
    expect(main.config.concurrency).toBe(4)
  })

  it('ein Schalter aus einem anderen Fenster bleibt: apply liest die Konfiguration vor dem Schreiben neu', async () => {
    const { wrapper, main } = await mountSection()
    main.config = { ...DEFAULT_AUTOPILOT, on: true }
    await wrapper.get('select.concurrency').setValue('3')
    await afterDelay()
    expect(main.config).toEqual({ ...DEFAULT_AUTOPILOT, on: true, concurrency: 3 })
  })

  it('scheitert das Schreiben, steht der Grund als Zustandswort am Abschnitt; das nächste Schreiben räumt es', async () => {
    const logged = vi.spyOn(console, 'error').mockImplementation(() => undefined)
    const { wrapper, api, main } = await mountSection()
    api.answer(contract.autopilot.saveConfig, () => Promise.reject(new Error('Platte voll')))
    await wrapper.get('select.concurrency').setValue('2')
    await afterDelay()
    const state = wrapper.get('[role="status"]')
    expect(state.text()).toMatch(/^Nicht gespeichert: /)
    expect(state.classes()).toContain('error')
    api.answer(contract.autopilot.saveConfig, (next) => void (main.config = next))
    await wrapper.get('select.concurrency').setValue('3')
    await afterDelay()
    expect(main.config.concurrency).toBe(3)
    expect(wrapper.find('[role="status"]').exists()).toBe(false)
    expect(logged).toHaveBeenCalledOnce()
    logged.mockRestore()
  })
})

describe('Abschnitt Autopilot: abgelehnte Vorlage (Q76)', () => {
  it('schreibt weder nach der Frist noch beim Verlassen, nennt den Grund an der Vorlage und „Nicht gespeichert“', async () => {
    const { wrapper, api } = await mountSection()
    useWorkflowTemplatesStore().templateLists = { repo: [taskTemplate('')], local: [], invalid: [] }
    await wrapper.get('select.concurrency').setValue('2')
    await afterDelay()
    const select = wrapper.get('select.template-auto-ticket')
    expect(select.attributes('aria-invalid')).toBe('true')
    expect(wrapper.get(`#${select.attributes('aria-describedby')}`).text()).toBe('bleibt in Ready')
    expect(wrapper.find('select.template-auto-bug-ticket').attributes('aria-invalid')).toBeUndefined()
    expect(wrapper.get('[role="status"]').text()).toBe('Nicht gespeichert')
    expect(api.autopilot.saveConfig).not.toHaveBeenCalled()
    wrapper.unmount()
    await flushPromises()
    expect(api.autopilot.saveConfig).not.toHaveBeenCalled()
  })

  it('ohne Konfiguration des Workflows keine Felder und kein Schreiben, auch nicht beim Verlassen', async () => {
    const { wrapper, api } = await mountSection()
    expect(wrapper.find('select.concurrency').exists()).toBe(true)
    await wrapper.get('select.concurrency').setValue('2')
    useWorkflowStateStore().config = undefined
    await afterDelay()
    expect(wrapper.find('select').exists()).toBe(false)
    wrapper.unmount()
    await flushPromises()
    expect(api.autopilot.saveConfig).not.toHaveBeenCalled()
  })

  it('ein Ziel links der Auslöserspalte heißt „Ziel links von Ready“', async () => {
    const { wrapper } = await mountSection()
    useWorkflowTemplatesStore().templateLists = { repo: [taskTemplate('inbox')], local: [], invalid: [] }
    await flushPromises()
    expect(wrapper.get('.template-refused').text()).toBe('Ziel links von Ready')
  })

  it('ohne Änderung kein „Nicht gespeichert“, auch wenn die gespeicherte Vorlage abgelehnt ist', async () => {
    const { wrapper } = await mountSection()
    useWorkflowTemplatesStore().templateLists = { repo: [taskTemplate('')], local: [], invalid: [] }
    await flushPromises()
    expect(wrapper.find('.template-refused').exists()).toBe(true)
    expect(wrapper.find('[role="status"]').exists()).toBe(false)
  })
})

describe('Abschnitt Autopilot: was beim Verlassen ungeschrieben bleibt, steht im Protokoll (Review)', () => {
  /** Die Einträge, die `reportError` über `console.error` schreibt. */
  const logs = (spy: ReturnType<typeof vi.spyOn>) => spy.mock.calls.map((call: unknown[]) => call.map(String).join(' '))

  it('eine abgelehnte Vorlage verwirft den Entwurf beim Verlassen nicht still: ein Eintrag', async () => {
    const logged = vi.spyOn(console, 'error').mockImplementation(() => undefined)
    const { wrapper } = await mountSection()
    useWorkflowTemplatesStore().templateLists = { repo: [taskTemplate('')], local: [], invalid: [] }
    await wrapper.get('select.concurrency').setValue('2')
    await afterDelay()
    expect(logged).not.toHaveBeenCalled()
    wrapper.unmount()
    await flushPromises()
    expect(logs(logged)).toEqual(['Autopilot-Einstellungen speichern: refused'])
    logged.mockRestore()
  })

  it('ohne Änderung schreibt und meldet das Verlassen nichts, auch mit abgelehnter gespeicherter Vorlage', async () => {
    const logged = vi.spyOn(console, 'error').mockImplementation(() => undefined)
    const { wrapper, api } = await mountSection()
    useWorkflowTemplatesStore().templateLists = { repo: [taskTemplate('')], local: [], invalid: [] }
    await flushPromises()
    wrapper.unmount()
    await flushPromises()
    expect(api.autopilot.saveConfig).not.toHaveBeenCalled()
    expect(logged).not.toHaveBeenCalled()
    logged.mockRestore()
  })

  it('scheitert das Schreiben beim Verlassen, steht es genau einmal im Protokoll', async () => {
    const logged = vi.spyOn(console, 'error').mockImplementation(() => undefined)
    const { wrapper, api } = await mountSection()
    api.answer(contract.autopilot.saveConfig, () => Promise.reject(new Error('Platte voll')))
    await wrapper.get('select.concurrency').setValue('2')
    wrapper.unmount()
    await flushPromises()
    expect(logged).toHaveBeenCalledOnce()
    expect(logs(logged)[0]).toMatch(/^Autopilot-Einstellungen speichern: /)
    logged.mockRestore()
  })

  it('ohne Konfiguration des Workflows steht „Nicht geladen“ in der gemeinsamen Klasse', async () => {
    const { wrapper } = await mountSection()
    useWorkflowStateStore().config = undefined
    await flushPromises()
    const state = wrapper.get('[role="status"]')
    expect(state.text()).toBe('Nicht geladen')
    expect(state.classes()).toContain('settings-section-state')
  })
})

it('Englisch aus dem Katalog', async () => {
  const api = createFakeApi()
  api.answer(contract.autopilot.config, () => DEFAULT_AUTOPILOT)
  const { wrapper } = mountWithApp(SettingsAutopilot, { api, language: 'en' })
  useWorkflowStateStore().config = workflow
  await flushPromises()
  expect(wrapper.findAll('h2').map((one) => one.text())).toEqual(['Pick up', 'Templates', 'Session'])
})
