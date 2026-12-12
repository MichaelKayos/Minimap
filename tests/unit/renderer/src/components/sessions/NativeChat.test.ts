import { flushPromises } from '@vue/test-utils'
import * as v from 'valibot'
import { afterEach, expect, it, vi } from 'vitest'
import { mountWithApp } from '@tests/unit/mount'
import { conversation } from '@src/shared/contract/native'
import { nativeEvent } from '@src/shared/sessions/native-session'
import { nativeReview } from '@src/shared/sessions/native-review'
import NativeChat from '@src/renderer/src/components/sessions/NativeChat.vue'

const sessionId = '0b2bcfa8-161a-4896-ae95-df56a14b722f'
const config = { cwd: '/repo', model: 'm', effort: null, profile: 'read-only' }
const base = {
  sessionId,
  providerId: 'fake',
  accountId: 'local',
  threadId: 'thread',
  sequence: 0,
  lastRun: null,
  phase: 'free'
}
const run = { sessionId, runId: 'run' }
const started = { ...run, kind: 'started', config, sequence: 1 }
const delta = { ...run, kind: 'text-delta', text: '<b>Hallo</b>', sequence: 2 }
const tool = {
  ...run,
  kind: 'tool',
  sequence: 3,
  tool: {
    actionId: 'a',
    action: 'command',
    target: 'npm test',
    status: 'completed',
    provenance: 'observed',
    exitCode: 0
  }
}
const end = { ...run, kind: 'completed', sequence: 4 }
const initial = v.parse(conversation, { snapshot: base, history: [] })
const running = v.parse(conversation, {
  snapshot: { ...base, phase: 'active', runId: 'run', config, pending: [], sequence: 2 },
  history: [{ commandId: '1', prompt: 'Start', events: [started, delta] }]
})
const mounts: { unmount(): void }[] = []
afterEach(() => {
  for (const mount of mounts.splice(0)) mount.unmount()
})
async function open(value = initial, language: 'de' | 'en' = 'de') {
  const start = vi.fn().mockResolvedValue({ value: running })
  const interrupt = vi.fn().mockResolvedValue({ value: true })
  const replay = vi.fn().mockResolvedValue({ value: { events: [tool, end] } })
  const unsubscribe = vi.fn()
  const result = mountWithApp(NativeChat, {
    language,
    attach: true,
    props: { sessionId: value.snapshot.sessionId, title: 'Test' },
    api: {
      native: {
        snapshot: vi.fn().mockResolvedValue({ value }),
        start,
        interrupt,
        replay,
        unsubscribe,
        capabilities: vi.fn().mockResolvedValue({
          value: {
            models: [{ id: 'm', efforts: [], defaultEffort: null }],
            profiles: ['read-only'],
            features: { stream: 'confirmed' },
            version: '1'
          }
        })
      },
      clipboard: { writeText: vi.fn().mockResolvedValue({ ok: true }) }
    }
  })
  mounts.push(result.wrapper)
  await flushPromises()
  return { ...result, start, interrupt, replay, unsubscribe }
}

it.each(['de', 'en'] as const)(
  'sendet in %s nur mit Enter außerhalb der Komposition und wartet auf die Bestätigung',
  async (language) => {
    const { wrapper, start, interrupt } = await open(initial, language)
    const field = wrapper.get('textarea')
    await field.setValue('Start')
    await field.trigger('keydown', { key: 'Enter', isComposing: true })
    await field.trigger('keydown', { key: 'Enter', shiftKey: true })
    expect(start).not.toHaveBeenCalled()
    await field.trigger('keydown', { key: 'Enter' })
    await flushPromises()
    expect(start).toHaveBeenCalledOnce()
    expect(wrapper.text()).toContain('<b>Hallo</b>')
    expect(wrapper.find('b').exists()).toBe(false)
    await field.setValue('Weiter')
    await field.trigger('keydown', { key: 'Enter' })
    expect(start).toHaveBeenCalledOnce()
    await wrapper.get('.interrupt').trigger('click')
    expect(interrupt).toHaveBeenCalledWith(run)
    expect(wrapper.text()).toContain(language === 'de' ? 'läuft' : 'running')
  }
)

it('holt fehlende Ereignisse nach und beendet beim Schließen nur das Abonnement', async () => {
  const { wrapper, api, replay, unsubscribe, interrupt } = await open(running)
  for (const event of [delta, end, end]) api.emitFor('native.updated', sessionId, v.parse(nativeEvent, event))
  await flushPromises()
  expect(replay).toHaveBeenCalledWith({ sessionId, after: 2 })
  expect(wrapper.findAll('details')).toHaveLength(1)
  expect(wrapper.text()).toContain('npm test')
  expect(wrapper.text()).toContain('frei')
  mounts.pop()?.unmount()
  expect(unsubscribe).toHaveBeenCalledWith(sessionId)
  expect(interrupt).not.toHaveBeenCalled()
})
it('führt Textteile vor und nach einem Werkzeug in der richtigen Reihenfolge und wahrt Leseposition und Fokus', async () => {
  const { wrapper, api } = await open(running)
  const history = wrapper.get('.history')
  Object.defineProperty(history.element, 'scrollHeight', { value: 800 })
  history.element.scrollTop = 20
  await history.trigger('scroll')
  const field = wrapper.get('textarea')
  field.element.focus()
  for (const event of [
    tool,
    { ...delta, text: 'Erster ', sequence: 4 },
    { ...delta, text: 'Teil', sequence: 5 },
    { ...end, sequence: 6 }
  ]) {
    api.emitFor('native.updated', sessionId, v.parse(nativeEvent, event))
  }
  await flushPromises()
  expect(wrapper.text()).toMatch(/Hallo.*npm test.*Erster Teil.*Auftrag abgeschlossen/)
  expect(history.element.scrollTop).toBe(20)
  expect(document.activeElement).toBe(field.element)
  await wrapper.get('.latest').trigger('click')
  expect(history.element.scrollTop).toBe(800)
})

it('zeigt den unbekannten Ausgang nach Verlust der Verbindung und bewahrt den Entwurf beim Wiederöffnen', async () => {
  const { wrapper, api, pinia } = await open(running)
  await wrapper.get('textarea').setValue('Entwurf')
  api.emitFor('native.updated', sessionId, v.parse(nativeEvent, { sessionId, sequence: 3, kind: 'connection-lost' }))
  await flushPromises()
  expect(wrapper.text()).toContain('Ausgang unbekannt')
  expect(wrapper.find('textarea').exists()).toBe(false)
  mounts.pop()?.unmount()
  expect(api.listeners('native.updated')).toBe(0)
  const next = mountWithApp(NativeChat, { props: { sessionId: initial.snapshot.sessionId, title: 'Test' }, api, pinia })
  mounts.push(next.wrapper)
  await flushPromises()
  expect(next.wrapper.get('textarea').element.value).toBe('Entwurf')
  expect(next.wrapper.text()).toContain('Hallo')
})
it('zeigt den Kontowechsel beim Fortsetzen und bewahrt den Verlauf', async () => {
  const ended = v.parse(conversation, { ...initial, snapshot: { ...base, phase: 'ended' } })
  const { wrapper, api } = await open(ended)
  api.native.resume.mockResolvedValue({ reason: 'wrong-account' })
  await wrapper.get('footer button').trigger('click')
  await flushPromises()
  expect(wrapper.text()).toContain('ursprünglichen Konto')
  expect(api.native.start).not.toHaveBeenCalled()
})

it('lädt beim Start in einem zweiten Fenster während der ersten Abfrage die Eingabe nach', async () => {
  const snapshot = vi.fn().mockResolvedValueOnce({ value: initial }).mockResolvedValue({ value: running })
  const { wrapper, api } = mountWithApp(NativeChat, {
    props: { sessionId: initial.snapshot.sessionId, title: 'Test' },
    api: {
      native: {
        snapshot,
        capabilities: vi.fn().mockResolvedValue({
          value: {
            version: '1',
            profiles: ['read-only'],
            models: [{ id: 'm', efforts: [], defaultEffort: null }],
            features: {}
          }
        })
      }
    }
  })
  mounts.push(wrapper)
  api.emitFor('native.updated', sessionId, v.parse(nativeEvent, started))
  api.emitFor('native.updated', sessionId, v.parse(nativeEvent, delta))
  await flushPromises()
  expect(snapshot).toHaveBeenCalledTimes(2)
  expect(wrapper.text()).toContain('Hallo')
  expect(wrapper.find('[role=alert]').exists()).toBe(false)
})
it('kennzeichnet auch einen gespeicherten Dateivorschlag ohne Patch im eingeklappten Verlauf', async () => {
  const { wrapper, api } = await open(running)
  api.emitFor(
    'native.updated',
    sessionId,
    v.parse(nativeEvent, {
      ...tool,
      tool: { action: 'file', actionId: 'proposal', provenance: 'proposal', target: 'a.ts', status: 'completed' }
    })
  )
  await flushPromises()
  expect(wrapper.get('summary').text()).toContain('Vorschlag')
})

it('kehrt mit Escape zur Dateiprüfung zurück und übernimmt eine gewählte Zeile in den fokussierten Entwurf', async () => {
  const { wrapper, api } = await open(running)
  const file = {
    ...tool,
    tool: { action: 'file', actionId: 'read', provenance: 'observed', target: 'a.ts', status: 'completed' }
  }
  api.emitFor('native.updated', sessionId, v.parse(nativeEvent, file))
  api.emitFor('native.updated', sessionId, v.parse(nativeEvent, end))
  await flushPromises()
  api.native.review.mockResolvedValue({
    value: v.parse(nativeReview, {
      entry: 'a.ts',
      cwd: '/repo',
      source: 'eins\nzwei',
      state: 'text',
      version: 'v1',
      base: null,
      diff: null,
      patch: null,
      partial: false
    })
  })
  const field = wrapper.get('textarea')
  await field.setValue('Bitte prüfen')
  await wrapper.get('summary').trigger('click')
  const trigger = wrapper.get('details button')
  await trigger.trigger('click')
  await flushPromises()
  expect(api.native.review).toHaveBeenCalledWith({ sessionId, sequence: file.sequence })
  const back = wrapper.get('.review button')
  expect(document.activeElement).toBe(back.element)
  await back.trigger('keydown', { key: 'Escape' })
  await flushPromises()
  expect(wrapper.find('.review').exists()).toBe(false)
  expect(document.activeElement).toBe(trigger.element)
  expect(wrapper.find('.remove-reference').exists()).toBe(false)

  await trigger.trigger('click')
  await flushPromises()
  await wrapper.get('.review input').setValue('2')
  await wrapper.get('.review button.reference').trigger('click')
  await flushPromises()
  expect(wrapper.find('.review').exists()).toBe(false)
  expect(wrapper.get('.remove-reference').text()).toContain('a.ts:2')
  expect(field.element.value).toBe('Bitte prüfen')
  expect(document.activeElement).toBe(field.element)
})
