// Neuladen des Fensters während eines Laufs von Ollama (ollama-integration/06, G30): Der Lauf geht weiter, die neue
// Seite bekommt mit dem Snapshot den bisherigen Stream und danach jedes weitere Ereignis.
import { afterEach, describe, expect, it, vi } from 'vitest'
import { contextStore } from '@src/main/adapters/ollama/context-store'
import { ollamaHttp } from '@src/main/adapters/ollama/http'
import { ollamaProvider } from '@src/main/adapters/ollama/provider'
import { environmentFiles } from '@src/main/adapters/node-files/text-files'
import { native } from '@src/shared/contract/native'
import { targets } from '@src/shared/provider-settings'
import type { NativeEvent } from '@src/shared/sessions/native-session'
import { fakeToolRegistry } from '@tests/fakes/local-tools'
import { nativeAppData } from '@tests/fakes/native-app-data'
import { chatLines } from '@tests/fakes/ollama-server'
import { cleanUp, folders, server } from '../../adapters/ollama/ollama-harness'
import { setup } from './native-harness'

afterEach(cleanUp)

const texts = (events: readonly NativeEvent[]) =>
  events.flatMap((event) => (event.kind === 'text-delta' ? [event.text] : [])).join('')

/** Was eine Seite über `native.updated` bekam. */
function updates(send: ReturnType<typeof vi.fn>): NativeEvent[] {
  return send.mock.calls.flatMap(([channel, event]) => (channel === 'native.updated' ? [event as NativeEvent] : []))
}

describe('Neuladen während eines Laufs von Ollama (G30)', () => {
  it('hängt die neu geladene Seite an den laufenden Stream: Snapshot mit dem bisherigen Text, dann weiter live', async () => {
    const fake = await server({
      // Die erste Runde streamt und bleibt offen, bis der Lauf unterbrochen wird.
      script: () => ({ lines: chatLines({ text: ['Ein ', 'Anfang'], done: false }), hold: true })
    })
    const { data } = await folders()
    const ollama = ollamaProvider({
      api: ollamaHttp(() => fake.port),
      installed: async () => true,
      chat: {
        store: contextStore(data),
        files: environmentFiles,
        tools: async () => fakeToolRegistry().registry,
        contextLength: () => 8192
      }
    })
    const provider = ollama.instance.native!
    const { a, call, scopes } = setup(
      'wait',
      nativeAppData(),
      undefined,
      undefined,
      undefined,
      undefined,
      undefined,
      provider
    )
    const opened = await call(native.open, targets.ollama.instanceId, a)
    if ('reason' in opened) throw new Error(opened.reason)
    const { sessionId } = opened.value.snapshot
    await call(native.snapshot, sessionId, a)
    const options = { model: 'qwen3:1.7b', effort: null, profile: 'approval' as const }
    const started = await call(
      native.start,
      { sessionId, commandId: 'eins', prompt: 'Erzähl', references: [], options },
      a
    )
    if ('reason' in started || started.value.snapshot.phase !== 'active') throw new Error('Lauf fehlt')
    const { runId } = started.value.snapshot
    await vi.waitFor(() => expect(texts(updates(a.send))).toBe('Ein Anfang'), { timeout: 5000 })

    // Das Fenster lädt neu: Der alte Bereich endet, die neue Seite fragt wie beim Öffnen des Chats.
    scopes.endScopeOf(a, 'reload')
    a.send.mockClear()
    const again = await call(native.snapshot, sessionId, a)
    if ('reason' in again) throw new Error(again.reason)
    expect(again.value.snapshot).toMatchObject({ phase: 'active', runId })
    const turn = again.value.history.at(-1)!
    expect(turn.prompt).toBe('Erzähl')
    expect(texts(turn.events)).toBe('Ein Anfang')

    // Weiter live: Ein weiteres Stück des laufenden Streams erreicht die neue Seite.
    fake.push(chatLines({ text: [' geht weiter'], done: false }))
    await vi.waitFor(() => expect(texts(updates(a.send))).toBe(' geht weiter'), { timeout: 5000 })

    // Das Unterbrechen kommt als Ereignis bei der neuen Seite an, der Text bleibt.
    expect(await call(native.interrupt, { sessionId, runId }, a)).toEqual({ value: true })
    await vi.waitFor(() => expect(updates(a.send).map((event) => event.kind)).toContain('interrupted'), {
      timeout: 5000
    })
    const after = await call(native.snapshot, sessionId, a)
    if ('reason' in after) throw new Error(after.reason)
    expect(after.value.snapshot).toMatchObject({ phase: 'free', lastRun: { result: { kind: 'interrupted' } } })
    expect(texts(after.value.history.at(-1)!.events)).toBe('Ein Anfang geht weiter')
    await ollama.dispose()
  })
})
