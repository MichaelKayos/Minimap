import { flushPromises } from '@vue/test-utils'
import * as v from 'valibot'
import { afterEach, expect, it, vi } from 'vitest'
import { mountWithApp } from '@tests/unit/mount'
import { conversation } from '@src/shared/contract/native'
import { nativeEvent } from '@src/shared/sessions/native-session'
import { nativeReview } from '@src/shared/sessions/native-review'
import NativeChat from '@src/renderer/src/components/sessions/NativeChat.vue'
import { useEnvironmentStore } from '@src/renderer/src/stores/environment'
import { useViewStore } from '@src/renderer/src/stores/view'
import { useNativeChatStore } from '@src/renderer/src/stores/native-chat'
import { useSessionsStore } from '@src/renderer/src/stores/sessions'
import { session } from '@tests/unit/builders'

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

it('bietet für eine ungesicherte Antwort nur erneutes Speichern an', async () => {
  const { wrapper, pinia, api, start } = await open(running)
  const sessions = useSessionsStore(pinia)
  sessions.sessions = [session({ id: sessionId, kind: 'native', historyUnsaved: true })]
  api.native.saveHistory.mockResolvedValueOnce({ reason: 'storage' }).mockResolvedValueOnce({ value: true })
  await flushPromises()
  await wrapper.get('.save-history').trigger('click')
  await flushPromises()
  expect(wrapper.text()).toContain('Kopiere wichtige Antworten')
  await wrapper.get('.save-history').trigger('click')
  expect(api.native.saveHistory).toHaveBeenCalledWith(sessionId)
  expect(start).not.toHaveBeenCalled()
  sessions.sessions = [session({ id: sessionId, kind: 'native' })]
  await flushPromises()
  expect(wrapper.find('.save-history').exists()).toBe(false)
})

it('zeigt beim Beobachten weder Eingabe noch Warteschlange und prüft den Zugriff erneut', async () => {
  const observed = { ...initial, observing: true as const }
  const { wrapper, api, start } = await open(observed)
  expect(wrapper.text()).toContain('Nur lesen')
  expect(wrapper.findComponent({ name: 'NativeQueue' }).exists()).toBe(false)
  expect(wrapper.find('textarea').exists()).toBe(false)
  expect(api.native.capabilities).not.toHaveBeenCalled()
  api.native.snapshot.mockResolvedValue({ value: initial })
  await wrapper.get('footer p button').trigger('click')
  await flushPromises()
  expect(wrapper.find('textarea').exists()).toBe(true)
  expect(start).not.toHaveBeenCalled()
})

it('sendet nur mit Enter außerhalb der Komposition und wartet auf die Bestätigung', async () => {
  const { wrapper, start, interrupt } = await open(initial)
  const field = wrapper.get('textarea')
  expect(wrapper.find('.interrupt').exists()).toBe(false)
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
  expect(wrapper.text()).toContain('läuft')
})

it('trennt eine fertige Antwort vom fehlgeschlagenen Test und bezieht das Ergebnis nur auf den aktuellen Auftrag', async () => {
  const failed = { ...tool, tool: { ...tool.tool, status: 'failed', exitCode: 1 } }
  const { wrapper } = await open(
    v.parse(conversation, {
      snapshot: base,
      history: [
        { commandId: '1', prompt: 'Test', events: [started, delta, failed, end] },
        {
          commandId: '2',
          prompt: 'Nochmal',
          events: [
            { ...started, sequence: 5 },
            { ...tool, sequence: 6 },
            { ...end, sequence: 7 }
          ]
        }
      ]
    })
  )
  expect(wrapper.findAll('.history [role=status]').map((item) => item.text())).toEqual([
    'Antwort beendet · Mindestens ein Schritt ist fehlgeschlagen.',
    'Auftrag abgeschlossen'
  ])
  await wrapper.get('.skip').trigger('click')
  expect(document.activeElement).toBe(wrapper.get('textarea').element)
})

it('zeigt gesendete Bezüge und öffnet die Datei neben der Session im richtigen Ordner', async () => {
  const value = v.parse(conversation, {
    snapshot: base,
    history: [
      {
        commandId: '1',
        prompt: 'Prüfe',
        references: [
          { kind: 'lines', entry: 'a.ts', from: 2, to: 5 },
          { kind: 'quote', text: 'Antwort' },
          { kind: 'attachment', name: 'Notiz.md' },
          { kind: 'skill', id: 'review' }
        ],
        events: [{ ...started, config: { ...config, cwd: 'C:/repo' } }, delta, tool, end]
      }
    ]
  })
  const { wrapper } = await open(value)
  expect(wrapper.get('.user ul').text()).toContain('Notiz.md')
  expect(wrapper.find('.user li button').exists()).toBe(false)
  useEnvironmentStore().environment = { name: 'Repo', path: 'C:/repo' }
  const view = useViewStore()
  await view.showDetail({ kind: 'session', id: value.snapshot.sessionId, reading: false })
  const file = wrapper.get('.user li button')
  expect(file.text()).toContain('a.ts:2–5')
  await wrapper.get('.find-button').trigger('click')
  const search = wrapper.get('input[type=search]')
  for (const label of ['a.ts:2–5', 'Notiz.md', 'review', 'Antwort']) {
    await search.setValue(label)
    expect(wrapper.get('.find [role=status]').text()).toBe('1 / 1')
  }
  await search.trigger('keydown', { key: 'Escape' })
  await file.trigger('click')
  await flushPromises()
  expect(view.activeFile).toBe('a.ts')
  expect(view.panes).toHaveLength(2)
  expect(view.jumpOf(view.activePane!)).toMatchObject({ line: 2 })
})

it('sucht im aktuellen Gespräch mit Strg+F, springt zyklisch und kehrt mit Escape zur Eingabe zurück', async () => {
  const { wrapper } = await open(
    v.parse(conversation, {
      snapshot: base,
      history: [
        { commandId: '1', prompt: 'Test [1]', events: [started, { ...delta, text: '**TEST** [1]' }, tool, end] }
      ]
    }),
    'en'
  )
  const field = wrapper.get('textarea')
  field.element.focus()
  await field.trigger('keydown', { key: 'f', ctrlKey: true })
  const search = wrapper.get('input[type=search]')
  expect(document.activeElement).toBe(search.element)
  await search.setValue('test [1]')
  const count = wrapper.get('.find [role=status]')
  expect(count.text()).toBe('1 / 2')
  await search.trigger('keydown', { key: 'Enter', shiftKey: true })
  expect(count.text()).toBe('2 / 2')
  await search.trigger('keydown', { key: 'Enter' })
  expect(count.text()).toBe('1 / 2')
  await wrapper.get('button[aria-label="Next match"]').trigger('click')
  expect(count.text()).toBe('2 / 2')
  await search.setValue('npm test')
  expect(count.text()).toBe('1 / 1')
  await search.setValue('???')
  expect(count.text()).toBe('No matches')
  await search.trigger('keydown', { key: 'Escape' })
  expect(wrapper.find('.find').exists()).toBe(false)
  expect(document.activeElement).toBe(field.element)
})

it('übernimmt die frühere Eingabe erst auf Wunsch in den laufenden Entwurf und bewahrt das Zitat', async () => {
  const { wrapper, start } = await open(running)
  const draft = useNativeChatStore().draftFor(running.snapshot.sessionId)
  draft.text = 'Aktuell'
  draft.quote = 'Zitat'
  const edit = wrapper.get('.edit-prompt')
  await edit.trigger('click')
  expect(draft.text).toBe('Aktuell')
  await wrapper.get('.restore .quiet').trigger('click')
  expect(document.activeElement).toBe(edit.element)
  expect(draft.text).toBe('Aktuell')
  await edit.trigger('click')
  await wrapper.get('.append').trigger('click')
  await flushPromises()
  expect(draft.text).toBe('Aktuell\n\nStart')
  expect(draft.quote).toBe('Zitat')
  expect(document.activeElement).toBe(wrapper.get('textarea').element)
  expect(start).not.toHaveBeenCalled()
})

it('lässt einen fehlgeschlagenen Auftrag vor einem erneuten Senden prüfen', async () => {
  const failed = { ...run, kind: 'failed', sequence: 3, reason: 'offline', reusable: true }
  const { wrapper, start } = await open(
    v.parse(conversation, {
      snapshot: base,
      history: [{ commandId: '1', prompt: 'Auftrag', events: [started, delta, failed] }]
    })
  )
  await wrapper.get('.retry-task').trigger('click')
  await flushPromises()
  expect(wrapper.get('textarea').element.value).toBe('Auftrag')
  expect(wrapper.get('footer').text()).toContain('bereits ausgeführt')
  expect(start).not.toHaveBeenCalled()
  await wrapper.get('textarea').setValue('Geänderter Auftrag')
  await wrapper.get('textarea').trigger('keydown', { key: 'Enter' })
  await flushPromises()
  expect(start).toHaveBeenCalledWith(expect.objectContaining({ prompt: 'Geänderter Auftrag' }))
})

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
  expect(wrapper.find('.retry-task').exists()).toBe(false)
  expect(wrapper.find('.edit-prompt').exists()).toBe(false)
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
  const draft = useNativeChatStore().draftFor(running.snapshot.sessionId)
  draft.references = Array.from({ length: 49 }, (_, i) => ({ kind: 'skill', id: 's' + i }))
  await wrapper.get('.review button.reference').trigger('click')
  expect(wrapper.get('.review [role=alert]').text()).toContain('Bezüge')
  draft.references = []
  await wrapper.get('.review button.reference').trigger('click')
  await flushPromises()
  expect(wrapper.find('.review').exists()).toBe(false)
  expect(wrapper.get('.attached').text()).toContain('a.ts:2')
  expect(field.element.value).toBe('Bitte prüfen')
  expect(document.activeElement).toBe(field.element)
})
