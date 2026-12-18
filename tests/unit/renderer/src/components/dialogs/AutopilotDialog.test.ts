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
import { useWorkflowTemplatesStore } from '@src/renderer/src/stores/workflow-templates'
import type { SessionTemplate } from '@src/shared/workflow/templates'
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

async function mountDialog(
  state: AutopilotView,
  saved: AutopilotConfig = DEFAULT_AUTOPILOT,
  props: { tab?: 'tickets' | 'settings' } = {}
) {
  const main = { config: saved }
  const api = createFakeApi()
  api.answer(contract.autopilot.config, () => main.config)
  api.answer(contract.autopilot.saveConfig, (next) => void (main.config = next))
  const mounted = mountWithApp(AutopilotDialog, { api, attach: true, props })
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

describe('Reiter „Tickets“', () => {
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

describe('Reiter „Einstellungen“: erst mit „Übernehmen“ (Q31)', () => {
  async function settings(saved: AutopilotConfig = DEFAULT_AUTOPILOT) {
    const mounted = await mountDialog(view({ on: saved.on }), saved)
    await mounted.wrapper.get('#autopilot-tab-settings').trigger('click')
    return mounted
  }

  it('eine Änderung zeigt „Verwerfen“ und „Übernehmen“, das ist der eine Hauptknopf', async () => {
    const { wrapper, api } = await settings()
    expect(wrapper.find('.actions .apply').exists()).toBe(false)
    await wrapper.get('select.concurrency').setValue('3')
    expect(wrapper.findAll('.actions .primary').map((one) => one.text())).toEqual(['Übernehmen'])
    expect(api.autopilot.saveConfig).not.toHaveBeenCalled()
  })

  it('„Verwerfen“ nimmt den Entwurf zurück', async () => {
    const { wrapper } = await settings()
    await wrapper.get('select.concurrency').setValue('3')
    await wrapper.get('.actions .discard').trigger('click')
    expect((wrapper.get('select.concurrency').element as HTMLSelectElement).value).toBe('1')
    expect(wrapper.find('.actions .apply').exists()).toBe(false)
  })

  it('„Übernehmen“ speichert die Einstellungen mit dem gespeicherten Schalter', async () => {
    const { wrapper, main } = await settings({ ...DEFAULT_AUTOPILOT, on: true })
    await wrapper.get('select.concurrency').setValue('2')
    await wrapper.get('select.permission-mode').setValue('plan')
    await wrapper.get('.actions .apply').trigger('click')
    await flushPromises()
    expect(main.config).toEqual({ ...DEFAULT_AUTOPILOT, on: true, concurrency: 2, permissionMode: 'plan' })
  })

  it('Berechtigungsmodus ohne „Alles erlauben“, vorgewählt „Automatisch“', async () => {
    const { wrapper } = await settings()
    const mode = wrapper.get('select.permission-mode')
    expect(mode.findAll('option').map((one) => one.attributes('value'))).not.toContain('bypassPermissions')
    expect((mode.element as HTMLSelectElement).value).toBe('auto')
  })

  it('Auslöserspalte bietet nur Ready an (Q35)', async () => {
    const { wrapper } = await settings()
    expect(
      wrapper
        .get('select.trigger')
        .findAll('option')
        .map((one) => one.text())
    ).toEqual(['Ready'])
  })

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

  it('lehnt „Übernehmen“ ab, solange eine Vorlage das Ticket in der Auslöserspalte lässt (Q76)', async () => {
    const { wrapper, api } = await settings()
    useWorkflowTemplatesStore().templateLists = { repo: [taskTemplate('')], local: [], invalid: [] }
    await wrapper.get('select.concurrency').setValue('2')
    const select = wrapper.get('select.template-auto-ticket')
    expect(select.attributes('aria-invalid')).toBe('true')
    expect(wrapper.get(`#${select.attributes('aria-describedby')}`).text()).toBe('bleibt in Ready')
    expect(wrapper.find('select.template-auto-bug-ticket').attributes('aria-invalid')).toBeUndefined()
    const apply = wrapper.get('.actions .apply')
    expect(apply.attributes('disabled')).toBeDefined()
    await apply.trigger('click')
    await flushPromises()
    expect(api.autopilot.saveConfig).not.toHaveBeenCalled()
  })

  it('ein Ziel links der Auslöserspalte heißt „Ziel links von Ready“ (Q76)', async () => {
    const { wrapper } = await settings()
    useWorkflowTemplatesStore().templateLists = { repo: [taskTemplate('inbox')], local: [], invalid: [] }
    await flushPromises()
    expect(wrapper.get('.template-refused').text()).toBe('Ziel links von Ready')
  })

  it('Schließen mit geändertem Entwurf fragt erst', async () => {
    const { wrapper } = await settings()
    await wrapper.get('select.concurrency').setValue('2')
    await wrapper.get('.dialog-heading .close').trigger('click')
    expect(wrapper.find('.discard-question').exists()).toBe(true)
    expect(wrapper.emitted('close')).toBeUndefined()
  })
})

describe('Tastatur', () => {
  it('Pfeiltasten wechseln den Reiter', async () => {
    const { wrapper } = await mountDialog(view())
    await wrapper.get('#autopilot-tab-tickets').trigger('keydown', { key: 'ArrowRight' })
    expect(wrapper.get('#autopilot-tab-settings').attributes('aria-selected')).toBe('true')
    expect(wrapper.get('#autopilot-tab-settings').attributes('tabindex')).toBe('0')
  })
})

describe('Reiter beim Öffnen (app-rahmen/75)', () => {
  it('ohne Angabe auf „Tickets“, von der Seite Einstellungen auf „Einstellungen“', async () => {
    const plain = await mountDialog(view())
    expect(plain.wrapper.get('#autopilot-tab-tickets').attributes('aria-selected')).toBe('true')
    plain.wrapper.unmount()
    const { wrapper } = await mountDialog(view(), DEFAULT_AUTOPILOT, { tab: 'settings' })
    expect(wrapper.get('#autopilot-tab-settings').attributes('aria-selected')).toBe('true')
    expect(document.activeElement?.id).toBe('autopilot-tab-settings')
  })
})
