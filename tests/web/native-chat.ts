import { createPinia } from 'pinia'
import { createApp } from 'vue'
import * as v from 'valibot'
import repair from '../../fixtures/native-review/repair.json'
import { nativeReview, comparedLines } from '../../src/shared/sessions/native-review'
import { native, conversation } from '../../src/shared/contract/native'
import { filledEntry } from '../../src/shared/contract/values'
import { clipboard } from '../../src/shared/contract/clipboard'
import { setLanguage } from '../../src/renderer/src/composables/use-i18n'
import NativeChat from '../../src/renderer/src/components/sessions/NativeChat.vue'
import '../../src/renderer/src/styles.css'
import '../../src/renderer/src/sessions/status.css'
import type { FakeTransport } from '../support/fake-transport'

/** Eine Session ohne Laufzeit für den Tastatur- und Split-Test unter /?view=native. */
export function showNativeChat(fake: FakeTransport) {
  const sessionId = '0b2bcfa8-161a-4896-ae95-df56a14b722f'
  const config = { model: 'demo', cwd: '/nordlicht', effort: null, profile: 'read-only' }
  const value = v.parse(conversation, {
    snapshot: {
      phase: 'free',
      sequence: 0,
      lastRun: null,
      providerId: 'fake',
      accountId: 'local',
      threadId: 'demo',
      sessionId
    },
    history: []
  })
  const reviewMode = new URLSearchParams(location.search).has('review')
  function add(prompt: string, answer: string) {
    const run = reviewMode ? repair.runs[value.history.length] : undefined
    const runId = String(value.history.length + 1)
    const event = () => ({ sessionId, runId, sequence: ++value.snapshot.sequence })
    const turn = v.parse(conversation.entries.history.item, {
      commandId: runId,
      prompt,
      events: [
        { ...event(), kind: 'started', config },
        { ...event(), kind: 'text-delta', text: answer },
        ...(run?.exitCode === 0
          ? [
              {
                ...event(),
                kind: 'tool',
                tool: {
                  actionId: 'edit',
                  action: 'file',
                  status: 'completed',
                  provenance: 'provider',
                  target: repair.entry,
                  diff: { text: repair.patch, coverage: 'unknown', base: null }
                }
              }
            ]
          : []),
        {
          ...event(),
          kind: 'tool',
          tool: {
            actionId: 'test',
            action: 'command',
            status: run?.status ?? 'completed',
            provenance: 'observed',
            target: 'npm test',
            output: run ? { text: run.output, truncated: false } : undefined,
            exitCode: run?.exitCode ?? 0
          }
        },
        { ...event(), kind: 'completed' }
      ]
    })
    value.history.push(turn)
  }
  if (reviewMode) {
    add('Teste die Anmeldung.', 'Ein Test schlägt fehl.')
    add('Korrigiere den Rückgabewert und prüfe die Änderung.', 'Die Änderung ist im Arbeitsordner.')
    fake.answer(native.review, () => ({
      value: v.parse(nativeReview, {
        entry: repair.entry,
        cwd: config.cwd,
        source: repair.after,
        state: 'text',
        base: repair.base,
        version: repair.version,
        diff: comparedLines(repair.before, repair.after),
        patch: repair.patch,
        partial: false
      })
    }))
  } else {
    add(
      'Wie funktioniert die Anmeldung?',
      'Der Browser bestätigt die Anmeldung. Die App prüft anschließend das Konto und öffnet die Session im Projektordner.'
    )
    add(
      'Was passiert, wenn ich das Fenster schließe?',
      'Der Auftrag läuft weiter. Beim nächsten Öffnen lädt die App den aktuellen Stand und ergänzt die fehlenden Nachrichten.'
    )
  }
  fake.answer(native.snapshot, () => ({ value }))
  fake.answer(native.files, () => ({
    value: v.parse(v.array(filledEntry), ['src/main.ts', 'src/index.ts', 'README.md'])
  }))
  fake.answer(native.skills, () => ({ value: ['review', 'commit'] }))
  fake.answer(native.capabilities, () => ({
    value: {
      version: '1',
      models: [{ id: 'demo', efforts: [], defaultEffort: null }],
      profiles: ['read-only'],
      features: { stream: 'confirmed', references: 'confirmed', skills: 'confirmed', attachments: 'confirmed' }
    }
  }))
  fake.answer(native.start, ({ prompt }) => {
    add(prompt, 'Nachricht im Testfenster empfangen.')
    return { value }
  })
  fake.answer(clipboard.writeText, () => ({ ok: true }))
  setLanguage(new URLSearchParams(location.search).get('lang') === 'en' ? 'en' : 'de')
  createApp(NativeChat, { sessionId: value.snapshot.sessionId, title: 'Anmeldung prüfen', style: 'height:100dvh' })
    .use(createPinia())
    .mount('#app')
}
