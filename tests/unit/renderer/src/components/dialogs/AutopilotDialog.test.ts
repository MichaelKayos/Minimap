import { flushPromises } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'
import { DEFAULT_AUTOPILOT, type AutopilotConfig } from '@src/shared/autopilot/config'
import type { AutopilotView } from '@src/shared/autopilot/runs'
import { contract } from '@src/shared/contract'
import { defaultConfig } from '@src/shared/workflow/config'
import AutopilotDialog from '@src/renderer/src/components/dialogs/AutopilotDialog.vue'
import { useAutopilotStore } from '@src/renderer/src/stores/autopilot'
import { useSessionsStore } from '@src/renderer/src/stores/sessions'
import { useWorkflowStateStore } from '@src/renderer/src/stores/workflow-state'
import { useSettingsPageStore } from '@src/renderer/src/stores/settings-page'
import { useViewStore } from '@src/renderer/src/stores/view'
import { createFakeApi } from '@tests/unit/fake-api'
import { mountWithApp } from '@tests/unit/mount'
import { session, ticket } from '@tests/unit/builders'
import { sid } from '@tests/fakes/session-id'

const path = (number: string): string => `.scratch/alpha/issues/${number}-t.md`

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

const workflow = defaultConfig(
  { inbox: 'Inbox', clarify: 'Clarify', ready: 'Ready', build: 'Build', verify: 'Verify', closed: 'Closed' },
  'P',
  'F',
  'B'
)

async function mountDialog(state: AutopilotView, saved: AutopilotConfig = DEFAULT_AUTOPILOT) {
  const main = { config: saved }
  const api = createFakeApi()
  api.answer(contract.autopilot.config, () => main.config)
  api.answer(contract.autopilot.saveConfig, (next) => void (main.config = next))
  const mounted = mountWithApp(AutopilotDialog, { api, attach: true })
  const board = useWorkflowStateStore()
  board.config = workflow
  board.snapshot = {
    root: '.scratch',
    features: [],
    unreadable: [],
    tickets: [
      ticket({ path: path('02'), number: '02', title: 'Zwei' }),
      ticket({ path: path('03'), number: '03', title: 'Drei', type: 'bug' }),
      ticket({ path: path('04'), number: '04', title: 'Vier' }),
      ticket({ path: path('05'), number: '05', title: 'Fünf', blockedBy: ['04'] })
    ]
  }
  useAutopilotStore().view = state
  await flushPromises()
  return { ...mounted, main }
}

const squash = (text: string): string => text.replace(/\s+/g, ' ').trim()

describe('Dialog „Autopilot“, Kopf und Fuß', () => {
  it('sperrt das Einschalten nur während der Laufzeit ohne Fenster', async () => {
    const { wrapper } = await mountDialog(view({ on: false, runningHeadless: true }))
    expect(wrapper.get('.subtitle').text()).toBe('läuft ohne Fenster')
    expect(wrapper.get('.switchOn').attributes('disabled')).toBeDefined()
    useAutopilotStore().view = view({ on: false })
    await flushPromises()
    expect(wrapper.get('.switchOn').attributes('disabled')).toBeUndefined()
  })

  it('Untertitel mit derselben Formel wie der Knopf', async () => {
    const { wrapper } = await mountDialog(view({ on: true, running: 1, pickable: [{ ticket: path('04') }] }))
    expect(squash(wrapper.get('.subtitle').text())).toBe('an · 1 von 1 läuft · 1 in Ready')
    expect(wrapper.find('.subtitle .status-running').exists()).toBe(true)
  })

  it('Untertitel ohne „n von m läuft“, wenn nichts läuft (Q46)', async () => {
    const { wrapper } = await mountDialog(view({ on: true, pickable: [{ ticket: path('04') }] }))
    expect(squash(wrapper.get('.subtitle').text())).toBe('an · 1 in Ready')
    expect(wrapper.find('.subtitle .status-running').exists()).toBe(false)
  })

  it('„Einschalten“ nach „angehalten“ hebt die Pause mit auf (Q44)', async () => {
    const paused = view({ on: false, paused: { reason: 'start-failures', at: 1 } })
    const { wrapper, api, main } = await mountDialog(paused)
    await wrapper.get('.actions .switchOn').trigger('click')
    await flushPromises()
    expect(main.config.on).toBe(true)
    expect(api.autopilot.resume).toHaveBeenCalledOnce()
  })

  it('angehalten: rot mit Grund, im Fuß „Fortsetzen“ als einziger Hauptknopf und „Ausschalten“', async () => {
    const { wrapper, api } = await mountDialog(view({ on: true, paused: { reason: 'start-failures', at: 1 } }))
    expect(squash(wrapper.get('.subtitle').text())).toBe('angehalten · 3 Starts gescheitert')
    expect(wrapper.find('.subtitle .status-failed').exists()).toBe(true)
    expect(wrapper.findAll('.actions .primary').map((one) => one.text())).toEqual(['Fortsetzen'])
    await wrapper.get('.actions .resume').trigger('click')
    expect(api.autopilot.resume).toHaveBeenCalledOnce()
    expect(wrapper.find('.actions .switchOff').exists()).toBe(true)
  })

  it('Limit ohne Zeitpunkt: „wartet · Limit erreicht“ und „Fortsetzen“, mit Zeitpunkt nur „Ausschalten“ (mehrere-konten/10)', async () => {
    const { wrapper, api } = await mountDialog(view({ on: true, limit: {} }))
    expect(squash(wrapper.get('.subtitle').text())).toBe('an · wartet · Limit erreicht')
    await wrapper.get('.actions .resume').trigger('click')
    expect(api.autopilot.resume).toHaveBeenCalledOnce()
    const known = await mountDialog(view({ on: true, limit: { until: new Date().setHours(23, 59) } }))
    expect(squash(known.wrapper.get('.subtitle').text())).toBe('an · wartet · Limit bis 23:59')
    expect(known.wrapper.find('.actions .resume').exists()).toBe(false)
  })

  it('„Einschalten“ nach einem Limit ohne Zeitpunkt setzt auch fort (mehrere-konten/10)', async () => {
    const { wrapper, api } = await mountDialog(view({ on: false, limit: {} }))
    await wrapper.get('.actions .switchOn').trigger('click')
    await flushPromises()
    expect(api.autopilot.resume).toHaveBeenCalledOnce()
  })

  it('„Einschalten“ wirkt sofort und ändert nur den Schalter (Q39)', async () => {
    const { wrapper, main } = await mountDialog(view(), { ...DEFAULT_AUTOPILOT, concurrency: 2 })
    expect(wrapper.findAll('.actions .primary').map((one) => one.text())).toEqual(['Einschalten'])
    await wrapper.get('.actions .switchOn').trigger('click')
    await flushPromises()
    expect(main.config).toEqual({ ...DEFAULT_AUTOPILOT, concurrency: 2, on: true })
  })

  it('„Ausschalten“, wenn er an ist', async () => {
    const { wrapper, main } = await mountDialog(view({ on: true }), { ...DEFAULT_AUTOPILOT, on: true })
    await wrapper.get('.actions .switchOff').trigger('click')
    await flushPromises()
    expect(main.config.on).toBe(false)
  })
})

describe('Dialog „Autopilot“ offen (Q47)', () => {
  it('meldet beim Öffnen und Schließen, dass der Wächter auch ausgeschaltet liest', async () => {
    const { wrapper, api } = await mountDialog(view())
    expect(api.autopilot.dialog).toHaveBeenLastCalledWith({ open: true })
    wrapper.unmount()
    expect(api.autopilot.dialog).toHaveBeenLastCalledWith({ open: false })
  })
})

describe('Tickets', () => {
  it('Hängengeblieben zuerst, mit Ursache, Ausgabe zum Aufklappen und „Erneut starten“', async () => {
    const { wrapper, api } = await mountDialog(
      view({
        stuck: [
          {
            ticket: path('02'),
            worktree: '/w/alpha-02',
            failed: { ticket: path('02'), reason: 'prepare-failed', at: Date.now(), output: 'npm ci\nExit 1' }
          }
        ]
      })
    )
    const first = wrapper.findAll('.group')[0]!
    expect(first.get('h2').text()).toContain('Hängengeblieben')
    expect(first.get('.status-failed').text()).toBe('Vorbereitung gescheitert')
    expect(first.find('.output').exists()).toBe(false)
    await first.get('.output-toggle').trigger('click')
    expect(wrapper.get('.output').text()).toContain('Exit 1')
    expect(first.get('.output-toggle').attributes('aria-expanded')).toBe('true')

    let finish: () => void = () => undefined
    api.answer(
      contract.autopilot.retry,
      () => new Promise((resolve) => (finish = () => resolve({ sessionId: sid('n') })))
    )
    await first.get('.retry').trigger('click')
    expect(first.get('.retry').text()).toBe('Startet …')
    expect(api.autopilot.retry).toHaveBeenCalledWith({ ticket: path('02') })
    finish()
    await flushPromises()
    expect(first.get('.retry').text()).toBe('Erneut starten')
  })

  it('In Arbeit mit braucht dich zuerst, Als Nächstes, Blockiert zugeklappt, Letzte Läufe', async () => {
    const { wrapper } = await mountDialog(
      view({
        pickable: [{ ticket: path('04') }],
        held: [{ ticket: path('05'), reason: 'blocked' }],
        runs: [
          { ticket: path('09'), title: 'Neun', start: 1, end: 2, result: 'check-red' },
          { ticket: path('02'), sessionId: sid('a'), start: 3, result: 'running' },
          { ticket: path('03'), sessionId: sid('b'), start: 4, result: 'running' }
        ]
      })
    )
    useSessionsStore().sessions = [session({ id: 'a', status: 'running' }), session({ id: 'b', status: 'needs-you' })]
    await flushPromises()
    const working = wrapper.get('.working')
    expect(working.findAll('.ticket-title').map((one) => one.text())).toEqual(['DreiBug', 'Zwei'])
    expect(working.find('.status-needs-you').text()).toBe('braucht dich')
    expect(wrapper.text()).toContain('Als Nächstes aus Ready (1)')
    const blocked = wrapper.get('details.blocked')
    expect(blocked.attributes('open')).toBeUndefined()
    expect(blocked.text()).toContain('blockiert durch #04')
    expect(wrapper.text()).toContain('Letzte Läufe')
    expect(wrapper.get('[aria-labelledby="autopilot-recent"] .status-failed').text()).toBe('Check rot')
  })
})

describe('Ohne Reiter Einstellungen (app-rahmen/89)', () => {
  it('der Dialog hat keine Reiter mehr und zeigt gleich die Tickets', async () => {
    const { wrapper } = await mountDialog(view({ pickable: [{ ticket: path('04') }] }))
    expect(wrapper.find('[role="tablist"]').exists()).toBe(false)
    expect(wrapper.find('[role="tab"]').exists()).toBe(false)
    expect(wrapper.find('select').exists()).toBe(false)
    expect(wrapper.text()).toContain('Als Nächstes aus Ready (1)')
  })

  it('das Zahnrad schließt den Dialog und öffnet die Seite Einstellungen beim Abschnitt Autopilot', async () => {
    const { wrapper } = await mountDialog(view())
    const gear = wrapper.get('.dialog-heading .settings')
    expect(gear.attributes('aria-label')).toBe('Einstellungen')
    await gear.trigger('click')
    await flushPromises()
    expect(wrapper.emitted('close')).toHaveLength(1)
    expect(useViewStore().page).toBe('settings')
    expect(useSettingsPageStore().section).toBe('autopilot')
  })

  it('„Schließen“ schließt ohne Rückfrage, im Fuß weder „Verwerfen“ noch „Übernehmen“', async () => {
    const { wrapper } = await mountDialog(view())
    expect(wrapper.findAll('.actions button').map((one) => one.text())).toEqual(['Einschalten', 'Schließen'])
    await wrapper.get('.dialog-heading .close').trigger('click')
    expect(wrapper.emitted('close')).toHaveLength(1)
  })
})
