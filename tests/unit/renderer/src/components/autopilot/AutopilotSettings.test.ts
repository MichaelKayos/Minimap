import { flushPromises } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'
import { DEFAULT_AUTOPILOT } from '@src/shared/autopilot/config'
import type { AutopilotView } from '@src/shared/autopilot/runs'
import { defaultConfig } from '@src/shared/workflow/config'
import AutopilotSettings from '@src/renderer/src/components/autopilot/AutopilotSettings.vue'
import { draftOf, type AutopilotDraft } from '@src/renderer/src/autopilot/autopilot-settings'
import { useAutopilotStore } from '@src/renderer/src/stores/autopilot'
import { useSessionsStore } from '@src/renderer/src/stores/sessions'
import { useWorkflowStateStore } from '@src/renderer/src/stores/workflow-state'
import { feature, session, ticket } from '@tests/unit/builders'
import { mountWithApp } from '@tests/unit/mount'

const workflow = {
  ...defaultConfig(
    { inbox: 'Inbox', clarify: 'Clarify', ready: 'Ready', build: 'Build', verify: 'Verify', closed: 'Closed' },
    'P',
    'F',
    'B'
  ),
  epics: [{ id: 'agentic', title: 'Agentic Development', description: '', features: [] }]
}

const path = (id: string, number: string): string => `.scratch/${id}/issues/${number}-t.md`
const tickets = [
  ticket({ path: path('kosten', '01'), feature: 'kosten', number: '01' }),
  ticket({ path: path('kosten', '02'), feature: 'kosten', number: '02', sessions: ['s'] }),
  ticket({ path: path('terminal', '01'), feature: 'terminal', number: '01' })
]

const view = (fields: Partial<AutopilotView> = {}): AutopilotView => ({
  known: true,
  on: false,
  concurrency: 1,
  running: 0,
  trigger: { kind: 'set', column: 'ready' },
  starting: [],
  pickable: [],
  held: [],
  claimed: [],
  stuck: [],
  runs: [],
  ...fields
})

async function mountSettings(draft: AutopilotDraft = draftOf(DEFAULT_AUTOPILOT), state = view()) {
  const mounted = mountWithApp(AutopilotSettings, { props: { draft } })
  const board = useWorkflowStateStore()
  board.config = workflow
  board.snapshot = {
    root: '.scratch',
    // Kosten ist für den Autopilot markiert (always-on-agents/20): Nur seine Tickets zählen „in Ready“.
    features: [
      feature({ id: 'kosten', title: 'Kosten', epic: 'agentic', autopilot: true }),
      feature({ id: 'terminal', title: 'Terminal' })
    ],
    unreadable: [],
    tickets
  }
  useSessionsStore().sessions = [session({ id: 's', status: 'running', location: 'background' })]
  useAutopilotStore().view = state
  await flushPromises()
  return mounted.wrapper
}

const lastChange = (wrapper: Awaited<ReturnType<typeof mountSettings>>): AutopilotDraft | undefined =>
  wrapper.emitted<[AutopilotDraft]>('change')?.at(-1)?.[0]

const squash = (text: string): string => text.replace(/\s+/g, ' ').trim()

describe('Felder des Abschnitts Autopilot der Einstellungen (app-rahmen/89)', () => {
  it('„Alle“: keine Auswahl der Features', async () => {
    const wrapper = await mountSettings()
    expect((wrapper.get('input[value="all"]').element as HTMLInputElement).checked).toBe(true)
    expect(wrapper.find('.feature-pick').exists()).toBe(false)
  })

  it('„Ausgewählte“: „n ausgewählt · m in Ready“ aus Board und Sessions, ohne Tickets mit lebender Session', async () => {
    const draft = { ...draftOf(DEFAULT_AUTOPILOT), scope: { kind: 'picked' as const, features: ['kosten'], epics: [] } }
    const wrapper = await mountSettings(draft)
    expect(squash(wrapper.get('.pick-count').text())).toBe('1 ausgewählt · 1 in Ready')
  })

  it('zählt Tickets nicht, deren Start gerade läuft', async () => {
    const draft = { ...draftOf(DEFAULT_AUTOPILOT), scope: { kind: 'picked' as const, features: ['kosten'], epics: [] } }
    const wrapper = await mountSettings(draft, view({ starting: [path('kosten', '01')] }))
    expect(squash(wrapper.get('.pick-count').text())).toBe('1 ausgewählt · 0 in Ready')
  })

  it('„Ausgewählte“ und zurück zu „Alle“ meldet den Geltungsbereich als Entwurf', async () => {
    const wrapper = await mountSettings()
    await wrapper.get('input[value="picked"]').trigger('change')
    expect(lastChange(wrapper)?.scope).toEqual({ kind: 'picked', features: [], epics: [] })
    await wrapper.get('input[value="all"]').trigger('change')
    expect(lastChange(wrapper)?.scope).toEqual({ kind: 'all' })
  })

  it('Gleichzeitig 1 bis 4; eine Wahl ändert nur den Entwurf', async () => {
    const wrapper = await mountSettings()
    expect(wrapper.findAll('select.concurrency option').map((one) => one.text())).toEqual(['1', '2', '3', '4'])
    await wrapper.get('select.concurrency').setValue('3')
    expect(lastChange(wrapper)).toEqual({ ...draftOf(DEFAULT_AUTOPILOT), concurrency: 3 })
  })

  it('Zeitgrenze: ab Werk 120 Minuten, änderbar, ohne „aus“ (laufgrenzen/05)', async () => {
    const wrapper = await mountSettings()
    const select = wrapper.get<HTMLSelectElement>('select.time-limit')
    expect(select.element.value).toBe('120')
    const choices = wrapper.findAll('select.time-limit option').map((one) => one.text())
    expect(choices).toEqual([30, 60, 90, 120, 180, 240, 480].map((minutes) => `${minutes} Minuten`))
    await select.setValue('60')
    expect(lastChange(wrapper)).toEqual({ ...draftOf(DEFAULT_AUTOPILOT), timeLimit: 60 })
  })

  it('Zeitgrenze: ein Wert von der Kommandozeile steht in der Auswahl', async () => {
    const wrapper = await mountSettings({ ...draftOf(DEFAULT_AUTOPILOT), timeLimit: 45 })
    expect(wrapper.get<HTMLSelectElement>('select.time-limit').element.value).toBe('45')
  })

  it('Profile seines Wegs ohne full, vorgewählt „Arbeitsordner freigeben“ (cli-aufrufe Q45)', async () => {
    const wrapper = await mountSettings()
    const mode = wrapper.get('select.permission-mode')
    expect(mode.findAll('option').map((one) => one.attributes('value'))).toEqual(['read-only', 'approval', 'workspace'])
    expect((mode.element as HTMLSelectElement).value).toBe('workspace')
  })

  it('„Alle“ und „Ausgewählte“ als Gruppe in einer Zeile, die Auswahl der Features darunter', async () => {
    const draft = { ...draftOf(DEFAULT_AUTOPILOT), scope: { kind: 'picked' as const, features: [], epics: [] } }
    const wrapper = await mountSettings(draft)
    const row = wrapper.get('[data-setting="autopilot-features"]')
    expect(row.attributes('role')).toBe('group')
    expect(row.findAll('input[type="radio"]')).toHaveLength(2)
    expect(row.find('.feature-pick').exists()).toBe(false)
    expect(wrapper.find('.feature-pick').exists()).toBe(true)
  })

  it('Auslöserspalte nur aus den Spalten, die taugen', async () => {
    const wrapper = await mountSettings()
    expect(wrapper.findAll('select.trigger option').map((one) => one.text())).toEqual(['Ready'])
  })

  it('Modell „Standard“ setzt keins', async () => {
    const wrapper = await mountSettings({ ...draftOf(DEFAULT_AUTOPILOT), model: 'opus' })
    expect(wrapper.findAll('select.model option')[0]!.text()).toBe('Standard')
    await wrapper.get('select.model').setValue('')
    expect(lastChange(wrapper)).toEqual(draftOf(DEFAULT_AUTOPILOT))
  })
})

it('wechselt zum Gemini-Turn mit angebotenem Modell und ohne Claude-Berechtigungsmodus', async () => {
  const wrapper = await mountSettings({ ...draftOf(DEFAULT_AUTOPILOT), model: 'opus' })
  await wrapper.get('select.provider').setValue('gemini')
  const draft = lastChange(wrapper)!
  expect(draft.provider).toBe('gemini')
  expect(draft.model).toBeUndefined()
  await wrapper.setProps({ draft })
  await flushPromises()
  expect(wrapper.find('select.permission-mode').exists()).toBe(false)
  await wrapper.get('select.model').setValue('gemini-test-dynamic')
  expect(lastChange(wrapper)?.model).toBe('gemini-test-dynamic')
  wrapper.unmount()
})
