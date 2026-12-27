import { describe, expect, it } from 'vitest'
import type { AutopilotView } from '@src/shared/autopilot/runs'
import { defaultConfig } from '@src/shared/workflow/config'
import AutopilotButton from '@src/renderer/src/components/autopilot/AutopilotButton.vue'
import { useAutopilotStore } from '@src/renderer/src/stores/autopilot'
import { useDialogsStore } from '@src/renderer/src/stores/dialogs'
import { useWorkflowStateStore } from '@src/renderer/src/stores/workflow-state'
import { mountWithApp } from '@tests/unit/mount'

const view = (fields: Partial<AutopilotView> = {}): AutopilotView => ({
  known: true,
  on: true,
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

async function mountButton(state: AutopilotView | undefined, language: 'de' | 'en' = 'de') {
  const mounted = mountWithApp(AutopilotButton, { language })
  useWorkflowStateStore().config = defaultConfig(
    { inbox: 'Inbox', clarify: 'Clarify', ready: 'Ready', build: 'Build', verify: 'Verify', closed: 'Closed' },
    'P',
    'F',
    'B'
  )
  useAutopilotStore().view = state
  await mounted.wrapper.vm.$nextTick()
  return mounted
}

const text = (wrapper: { text(): string }) => wrapper.text().replace(/\s+/g, ' ').trim()

describe('Knopf „Autopilot“', () => {
  it('zeigt die fremde Sperre und den Grund eines fehlgeschlagenen Abrufs als Wort', async () => {
    const locked = await mountButton(view({ on: false, runningHeadless: true }))
    expect(text(locked.wrapper)).toBe('Autopilot läuft ohne Fenster')
    const offline = await mountButton(view({ syncProblem: 'offline' }))
    expect(text(offline.wrapper)).toBe('Autopilot · offline')
  })

  it('aus: „Autopilot aus“, ohne Farbe', async () => {
    const { wrapper } = await mountButton(view({ on: false }))
    expect(text(wrapper)).toBe('Autopilot aus')
    expect(wrapper.classes()).toContain('off')
  })

  it('an: belegte Plätze und „n in Ready“; läuft nichts, ohne „n von m läuft“ und nicht blau (Q46)', async () => {
    const idle = await mountButton(view({ pickable: [{ ticket: 'a' }, { ticket: 'b' }] }))
    expect(text(idle.wrapper)).toBe('Autopilot · 2 in Ready')
    expect(idle.wrapper.classes()).not.toContain('status-running')

    const busy = await mountButton(view({ running: 1 }))
    expect(text(busy.wrapper)).toBe('Autopilot · 1 von 1 läuft · Ready leer')
    expect(busy.wrapper.classes()).toContain('status-running')
    // Punkt und Wort aus sessions/status.css: Der Punkt pulsiert im Takt der Sessions.
    expect(busy.wrapper.find('.status-dot').exists()).toBe(true)
    expect(busy.wrapper.get('.status-word').text()).toBe('1 von 1 läuft')
    expect(idle.wrapper.find('.status-word').exists()).toBe(false)
  })

  it('angehalten: rot, als Wort', async () => {
    const { wrapper } = await mountButton(view({ paused: { reason: 'start-failures', at: 1 } }))
    expect(text(wrapper)).toBe('Autopilot angehalten')
    expect(wrapper.classes()).toContain('status-failed')
    expect(wrapper.get('.status-word').text()).toBe('angehalten')
  })

  it('vor der ersten Lesung und solange sie scheitert: der Schalter als Wort, „Autopilot an“ (Q79)', async () => {
    const { wrapper } = await mountButton(view({ known: false, trigger: undefined }))
    expect(text(wrapper)).toBe('Autopilot an')
    expect(wrapper.classes()).not.toContain('status-running')
    const off = await mountButton(view({ known: false, trigger: undefined, on: false }))
    expect(text(off.wrapper)).toBe('Autopilot aus')
    const en = await mountButton(view({ known: false, trigger: undefined }), 'en')
    expect(text(en.wrapper)).toBe('Autopilot on')
  })

  it('vor der ersten Lesung, aber ein Start läuft: die belegten Plätze statt „an“', async () => {
    const { wrapper } = await mountButton(view({ known: false, trigger: undefined, running: 1 }))
    expect(text(wrapper)).toBe('Autopilot · 1 von 1 läuft')
  })

  it('ohne Stand nur der Name', async () => {
    const { wrapper } = await mountButton(undefined)
    expect(text(wrapper)).toBe('Autopilot')
  })

  it('heißt auch auf Englisch „Autopilot“', async () => {
    const { wrapper } = await mountButton(view({ on: false }), 'en')
    expect(text(wrapper)).toBe('Autopilot off')
  })

  it('ein Klick öffnet den Dialog', async () => {
    const { wrapper } = await mountButton(view())
    await wrapper.trigger('click')
    expect(useDialogsStore().open).toEqual({ kind: 'autopilot' })
  })
})
