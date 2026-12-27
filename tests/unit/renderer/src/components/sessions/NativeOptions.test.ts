import { flushPromises } from '@vue/test-utils'
import { defineComponent, h, ref } from 'vue'
import { describe, expect, it, vi } from 'vitest'
import { parse } from 'valibot'
import { mountWithApp } from '@tests/unit/mount'
import NativeChat from '@src/renderer/src/components/sessions/NativeChat.vue'
import { conversation } from '@src/shared/contract/native'
import { useNoticesStore } from '@src/renderer/src/stores/notices'
import { nativeEvent } from '@src/shared/sessions/native-session'
import { formatTime } from '@src/renderer/src/util/format'
import NativeOptions from '@src/renderer/src/components/sessions/NativeOptions.vue'
import { newDraft } from '@src/renderer/src/sessions/native-queue'
import type { NativeDraft } from '@src/shared/contract/native'
import type { NativeCapabilities } from '@src/shared/sessions/native-provider'
import type { SessionId } from '@src/shared/brands'
import type { NativeSnapshot } from '@src/shared/sessions/native-session'

const sessionId = '75cc9116-cc41-48df-a12e-8daf5cd164a1'
const run = { sessionId, runId: 'run' }
const config = { cwd: '/repo', model: 'original', effort: 'high', profile: 'approval' }
const request = { requestId: 'q', actionId: 'a', kind: 'file', subject: 'main.ts' }
const waiting = parse(conversation, {
  snapshot: {
    ...run,
    providerId: 'fake',
    accountId: 'account',
    threadId: 'thread',
    lastRun: null,
    phase: 'active',
    config,
    pending: [request],
    sequence: 2
  },
  history: [
    {
      commandId: 'first',
      prompt: 'Start',
      events: [
        { ...run, sequence: 1, kind: 'started', config },
        { ...run, sequence: 2, kind: 'requested', request }
      ]
    }
  ]
})
const catalog = {
  version: '1',
  models: [
    { id: 'original', efforts: ['high'], defaultEffort: 'high' },
    { id: 'small', efforts: ['low', 'medium'], defaultEffort: 'low' }
  ],
  profiles: ['approval', 'read-only'],
  features: { stream: 'confirmed', sandbox: 'confirmed', 'file-approval': 'confirmed', 'command-approval': 'confirmed' }
}

async function setup(commandApproval = 'confirmed', value = waiting) {
  const start = vi.fn().mockResolvedValue({ reason: 'permission-required' })
  const result = mountWithApp(NativeChat, {
    attach: true,
    props: { sessionId: waiting.snapshot.sessionId, title: 'Test' },
    api: {
      native: {
        snapshot: vi.fn().mockResolvedValue({ value }),
        capabilities: vi.fn().mockResolvedValue({
          value: { ...catalog, features: { ...catalog.features, 'command-approval': commandApproval } }
        }),
        start,
        answer: vi.fn().mockResolvedValue({ value: true })
      }
    }
  })
  await flushPromises()
  const update = (event: object) =>
    result.api.emitFor('native.updated', sessionId, parse(nativeEvent, { ...run, ...event }))
  return { ...result, start, update }
}

function commandRun(providerId: string, shell = false) {
  const command = { ...request, kind: 'command', subject: 'npm test' }
  const options = shell ? { ...config, shell } : config
  return parse(conversation, {
    snapshot: { ...waiting.snapshot, providerId, config: options, pending: [command] },
    history: [
      {
        commandId: 'command',
        prompt: 'Prüfe',
        events: [
          { ...run, sequence: 1, kind: 'started', config: options },
          { ...run, sequence: 2, kind: 'requested', request: command }
        ]
      }
    ]
  })
}
it('zeigt den letzten Kontextstand auch während einer Rückfrage und löscht ihn nach Verdichtung', async () => {
  const { wrapper, update } = await setup()
  const indicator = wrapper.get('.percentage')
  expect(indicator.text()).toBe('—')
  await wrapper.get('.context').trigger('click')
  expect(wrapper.find('meter').exists()).toBe(false)
  expect(wrapper.get('.usage .origin').text()).toBe('Unbekannt')
  update({ kind: 'context-usage', usage: { used: 12345, limit: 50000, origin: 'reported' }, sequence: 3 })
  await flushPromises()
  expect(indicator.text()).toContain('25')
  expect(wrapper.get('meter').attributes('max')).toBe('50000')
  expect(wrapper.get('.usage').text()).toContain('12.345 von 50.000 Tokens · 37.655 frei')
  expect(wrapper.get('.usage .origin').text()).toBe('Gemeldet')
  update({ kind: 'context-usage', usage: null, sequence: 4 })
  await flushPromises()
  expect(indicator.text()).toBe('—')
  expect(wrapper.find('meter').exists()).toBe(false)
  expect(wrapper.get('.usage .origin').text()).toBe('Unbekannt')
  wrapper.unmount()
})

it('zeigt eine Schätzung mit Wert und Zeitpunkt, aber ohne Prozent, freie Kapazität und Balken', async () => {
  const { wrapper, update } = await setup()
  const measuredAt = Date.UTC(2026, 11, 18, 9, 30)
  update({ kind: 'context-usage', usage: { used: 48000, limit: 50000, origin: 'estimated', measuredAt }, sequence: 3 })
  await flushPromises()
  const meter = wrapper.get('.context-meter')
  expect(meter.attributes('aria-description')?.replace(/\s/g, ' ')).toBe(
    'Kontext belegt · Geschätzt · Nur wenig Kontext verfügbar'
  )
  expect(wrapper.get('.percentage').text()).toBe('—')
  await meter.trigger('click')
  expect(wrapper.find('meter').exists()).toBe(false)
  const usage = wrapper.get('.usage').text()
  expect(usage).toContain('48.000 von 50.000 Tokens')
  expect(usage).not.toContain('frei')
  expect(usage).not.toMatch(/96\s%/)
  expect(wrapper.get('.usage .origin').text()).toBe('Geschätzt')
  expect(wrapper.get('.usage .measured-at').text()).toBe(formatTime(measuredAt))
  wrapper.unmount()
})

it('entwertet die Anzeige beim Modellwechsel im Entwurf und sperrt bei Warnstufe nichts', async () => {
  const { wrapper, update } = await setup()
  update({ kind: 'context-usage', usage: { used: 48000, limit: 50000, origin: 'reported' }, sequence: 3 })
  update({ kind: 'resolved', decision: 'deny', requestId: 'q', actionId: 'a', sequence: 4 })
  update({ kind: 'completed', sequence: 5 })
  await flushPromises()
  const meter = wrapper.get('.context-meter')
  const label = () => meter.attributes('aria-description')?.replace(/\s/g, ' ')
  expect(label()).toBe('Kontext belegt · 96 % · Gemeldet · Nur wenig Kontext verfügbar')
  await wrapper.get('textarea').setValue('Weiter')
  expect(wrapper.get('.send').attributes('disabled')).toBeUndefined()
  const choose = async (model: string) => {
    await wrapper.get('.selection').trigger('click')
    await wrapper.get('[data-option="' + model + '"]').trigger('click')
    await flushPromises()
  }
  await choose('small')
  expect(label()).toBe('Kontext belegt · Unbekannt')
  expect(wrapper.get('.percentage').text()).toBe('—')
  await choose('original')
  expect(wrapper.get('.percentage').text()).toMatch(/^96\s%$/)
  wrapper.unmount()
})

it.each(['claude', 'codex'])(
  'fordert für %s eine eigene Shell-Wahl und verwirft sie beim Profilwechsel',
  async (provider) => {
    const { wrapper, update, start, api } = await setup('confirmed', commandRun(provider))
    expect(wrapper.find('.native-decision .primary').exists()).toBe(false)
    expect(wrapper.get('.access').text()).toBe('Mit Dateifreigabe')
    update({ kind: 'resolved', decision: 'deny', requestId: 'q', actionId: 'a', sequence: 3 })
    update({ kind: 'completed', sequence: 4 })
    await flushPromises()
    await wrapper.get('.access').trigger('click')
    const choose = async (key: string) => {
      await wrapper.get('[data-option="' + key + '"]').trigger('click')
      expect(wrapper.find('[role=menu]').exists()).toBe(false)
    }
    await choose('approval')
    expect(wrapper.get('.access').text()).toBe('Mit Dateifreigabe')
    await wrapper.get('.access').trigger('click')
    expect(wrapper.get('[data-option="shell"]').attributes('aria-checked')).toBe('false')
    expect(wrapper.get('[role=menu]').text()).toContain('außerhalb des Arbeitsordners')
    await choose('shell')
    expect(wrapper.get('.access').text()).toBe('Erst fragen')
    await wrapper.get('.access').trigger('click')
    await choose('read-only')
    await wrapper.get('.access').trigger('click')
    await choose('approval')
    await wrapper.get('.access').trigger('click')
    expect(wrapper.get('[data-option="shell"]').attributes('aria-checked')).toBe('false')
    await choose('shell')
    await wrapper.get('.context').trigger('click')
    expect(wrapper.get('.context-popup').text()).not.toContain('Erst fragen')
    await wrapper.get('.context-popup .close').trigger('click')
    expect(api.native.answer).not.toHaveBeenCalled()
    await wrapper.get('textarea').setValue('Prüfe die Tests')
    await wrapper.get('form').trigger('submit')
    await flushPromises()
    expect(start).toHaveBeenCalledWith(
      expect.objectContaining({
        options: expect.objectContaining({ profile: 'approval', shell: true })
      })
    )
    wrapper.unmount()
  }
)

it.each(['claude', 'codex'])(
  'bindet die Warnung und die einmalige Freigabe an den aktiven Befehl von %s',
  async (provider) => {
    const { wrapper, update, api } = await setup('confirmed', commandRun(provider, true))
    await wrapper.get('.access').trigger('click')
    const shell = wrapper.get('[data-option="shell"]')
    expect(shell.attributes('aria-checked')).toBe('true')
    expect(shell.attributes('aria-disabled')).toBe('true')
    await wrapper.get('[role=menu]').trigger('keydown', { key: 'Escape' })
    const card = wrapper.get('.native-decision')
    expect(card.text()).toContain('Benutzerrechten')
    expect(card.text()).toContain('außerhalb des Arbeitsordners')
    expect(card.text()).toContain('npm test')
    expect(api.native.answer).not.toHaveBeenCalled()
    await card.get('.primary').trigger('click')
    expect(api.native.answer).toHaveBeenCalledWith(
      expect.objectContaining({ decision: 'approve', requestId: 'q', subject: 'npm test' })
    )
    update({
      kind: 'requested',
      request: { ...request, kind: 'command', requestId: 'again', actionId: 'b', subject: 'npm run check' },
      sequence: 3
    })
    update({ kind: 'resolved', decision: 'approve', requestId: 'q', actionId: 'a', sequence: 4 })
    await flushPromises()
    expect(wrapper.get('.native-decision').text()).toContain('npm run check')
    expect(api.native.answer).toHaveBeenCalledOnce()
    wrapper.unmount()
  }
)

it('benennt die Dateifreigabe ausdrücklich und erklärt die gesperrte Shell', async () => {
  const { wrapper, update } = await setup('unsupported')
  expect(wrapper.get('.access').text()).toBe('Mit Dateifreigabe')
  update({ kind: 'resolved', decision: 'deny', requestId: 'q', actionId: 'a', sequence: 3 })
  update({ kind: 'completed', sequence: 4 })
  await flushPromises()
  await wrapper.get('.access').trigger('click')
  expect(wrapper.get('[role=menu]').text()).toContain('Shell-Befehle sind gesperrt')
  const approval = wrapper.get('[data-option="approval"]')
  expect(approval.attributes('aria-disabled')).toBe('false')
  expect(wrapper.find('[data-option="shell"]').exists()).toBe(false)
  await approval.trigger('click')
  expect(wrapper.get('.access').text()).toBe('Mit Dateifreigabe')
  wrapper.unmount()
})

it('trennt Modellauswahl und offene Freigabe und erhält den Fokus im Kontext beim Abschluss', async () => {
  const { wrapper, update, start } = await setup()
  await wrapper.get('.selection').trigger('click')
  await wrapper.get('[data-option="small"]').trigger('click')
  expect(useNoticesStore().notice?.text).toContain('Anbieterstandard')
  await wrapper.get('.selection').trigger('click')
  expect(wrapper.find('[role=menu] p').exists()).toBe(false)
  await wrapper.get('[data-option="medium"]').trigger('click')
  expect(wrapper.get('.native-decision').text()).toContain('original · high')
  await wrapper.get('.access').trigger('click')
  expect(wrapper.get('[role=menu]').text()).toContain('erst nach')
  expect(wrapper.get('[role=menuitemradio]').attributes('aria-disabled')).toBe('true')
  await wrapper.get('[role=menu]').trigger('keydown', { key: 'Escape' })
  await wrapper.get('.context').trigger('click')
  const close = wrapper.get<HTMLButtonElement>('.context-popup .close')
  close.element.focus()
  expect(wrapper.get('.selection').text()).toContain('Mittel')
  expect(wrapper.get('.context-popup').text()).not.toMatch(/Laufender Auftrag|Nächster Auftrag/)
  update({ kind: 'resolved', decision: 'deny', requestId: 'q', actionId: 'a', sequence: 3 })
  update({ kind: 'completed', sequence: 4 })
  await flushPromises()
  expect(wrapper.get('.context-popup').text()).not.toMatch(/Letzter Auftrag|Nächster Auftrag/)
  expect(document.activeElement).toBe(close.element)
  await close.trigger('click')
  await wrapper.get('.access').trigger('click')
  await wrapper.get('[data-option="approval"]').trigger('click')
  await wrapper.get('textarea').setValue('Nächster Auftrag')
  await wrapper.get('form').trigger('submit')
  await flushPromises()
  expect(start).toHaveBeenCalledWith(
    expect.objectContaining({ options: { model: 'small', effort: 'medium', profile: 'approval' } })
  )
  expect(wrapper.text()).toContain('abgelehnt')
  wrapper.unmount()
})

it('bindet die Ablehnung an die Anfrage, fokussiert die Folgekarte und sperrt abgelaufene Entscheidungen', async () => {
  const { wrapper, update, api } = await setup()
  await wrapper.get('.native-decision button').trigger('click')
  expect(api.native.answer).toHaveBeenCalledWith(
    expect.objectContaining({ decision: 'deny', requestId: 'q', subject: 'main.ts' })
  )
  update({ kind: 'requested', request: { ...request, requestId: 'new', deadline: 1 }, sequence: 3 })
  update({ kind: 'resolved', decision: 'deny', requestId: 'q', actionId: 'a', sequence: 4 })
  await flushPromises()
  expect(wrapper.get('.native-decision').text()).toContain('abgelaufen')
  expect(document.activeElement).toBe(wrapper.get('.native-decision').element)
  await wrapper.get('.native-decision button.primary').trigger('click')
  expect(api.native.answer).toHaveBeenCalledOnce()
  wrapper.unmount()
})

it.each([
  ['ollama', 'Ollama · Modell und Aufwand · original · Denken an'],
  ['codex', 'Codex · Modell und Aufwand · original · Hoch']
])('nennt im Tooltip des Modell-Chips für %s den Anzeigenamen des Anbieters', async (providerId, title) => {
  const value = parse(conversation, { ...waiting, snapshot: { ...waiting.snapshot, providerId } })
  const { wrapper } = await setup('confirmed', value)
  expect(wrapper.get('.native-options .selection').attributes('title')).toBe(title)
  wrapper.unmount()
})

describe('Bestätigung von Ohne Rückfragen in der Zeile der Wahl (cli-aufrufe/40)', () => {
  const offered = {
    ...catalog,
    profiles: ['read-only', 'approval', 'workspace', 'full'],
    features: { ...catalog.features, 'workspace-write': 'confirmed', bypass: 'confirmed' }
  } as NativeCapabilities
  /** Zwei Chats nebeneinander, je mit eigener Session und eigenen Optionen. */
  function mountTwo() {
    const values = { a: ref(startOptions()), b: ref(startOptions()) }
    const Host = defineComponent({
      setup() {
        const one = (id: 'a' | 'b') =>
          h('div', { class: 'chat-' + id }, [
            h(NativeOptions, {
              sessionId: ('sitzung-' + id) as SessionId,
              capabilities: offered,
              snapshot: { phase: 'draft', providerId: 'claude' as NativeSnapshot['providerId'] },
              draft: newDraft(),
              busy: false,
              modelValue: values[id].value,
              'onUpdate:modelValue': (value: NativeDraft['options']) => (values[id].value = value)
            })
          ])
        return () => h('div', [one('a'), one('b')])
      }
    })
    return { ...mountWithApp(Host, { attach: true, language: 'de' }), values }
  }
  const startOptions = (): NativeDraft['options'] => ({ model: 'original', effort: 'high', profile: 'read-only' })

  it('fragt an Ort und Stelle, setzt erst mit Bestätigen und nur einmal je Session', async () => {
    const { wrapper, values } = mountTwo()
    const chat = wrapper.get('.chat-a')
    await chat.get('.access').trigger('click')
    await chat.get('[data-option="full"]').trigger('click')
    const row = chat.get('.full-confirmation')
    expect(chat.find('[role=menu]').exists()).toBe(true)
    expect(row.text()).toContain('Bestätigung offen')
    // Im Menü kleine Knöpfe wie die Einträge.
    expect(row.findAll('button').every((item) => item.classes('small'))).toBe(true)
    expect(chat.get('[role=menu]').text()).toContain('ohne jede Rückfrage')
    expect(values.a.value.profile).toBe('read-only')
    expect(chat.get('.access').text()).toBe('Nur lesen')
    await row.get('.confirm').trigger('click')
    expect(values.a.value.profile).toBe('full')
    expect(chat.find('[role=menu]').exists()).toBe(false)
    expect(chat.get('.access').text()).toBe('Ohne Rückfragen')

    await chat.get('.access').trigger('click')
    await chat.get('[data-option="read-only"]').trigger('click')
    await chat.get('.access').trigger('click')
    await chat.get('[data-option="full"]').trigger('click')
    expect(values.a.value.profile).toBe('full')
    expect(chat.find('.full-confirmation').exists()).toBe(false)

    const other = wrapper.get('.chat-b')
    await other.get('.access').trigger('click')
    await other.get('[data-option="full"]').trigger('click')
    expect(other.find('.full-confirmation').exists()).toBe(true)
    expect(values.b.value.profile).toBe('read-only')
    wrapper.unmount()
  })

  it('lässt beim Abbrechen und beim Schließen des Menüs das vorige Profil', async () => {
    const { wrapper, values } = mountTwo()
    const chat = wrapper.get('.chat-a')
    await chat.get('.access').trigger('click')
    await chat.get('[data-option="workspace"]').trigger('click')
    await chat.get('.access').trigger('click')
    await chat.get('[data-option="full"]').trigger('click')
    await chat.get('.full-confirmation .cancel').trigger('click')
    expect(chat.find('.full-confirmation').exists()).toBe(false)
    expect(values.a.value.profile).toBe('workspace')
    await chat.get('[data-option="full"]').trigger('click')
    await chat.get('[role=menu]').trigger('keydown', { key: 'Escape' })
    await flushPromises()
    expect(values.a.value.profile).toBe('workspace')
    await chat.get('.access').trigger('click')
    expect(chat.find('.full-confirmation').exists()).toBe(false)
    expect(chat.get('[data-option="workspace"]').attributes('aria-checked')).toBe('true')
    wrapper.unmount()
  })

  it('verwirft die offene Bestätigung, wenn der Knopf das Menü schließt', async () => {
    const { wrapper, values } = mountTwo()
    const chat = wrapper.get('.chat-a')
    await chat.get('.access').trigger('click')
    await chat.get('[data-option="full"]').trigger('click')
    await chat.get('.access').trigger('click')
    expect(chat.find('[role=menu]').exists()).toBe(false)
    await chat.get('.selection').trigger('click')
    await chat.get('[data-option="original"]').trigger('click')
    expect(chat.find('[role=menu]').exists()).toBe(false)
    await chat.get('.access').trigger('click')
    expect(chat.find('.full-confirmation').exists()).toBe(false)
    expect(values.a.value.profile).toBe('read-only')
    wrapper.unmount()
  })
})
