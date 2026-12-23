import { jsonNativeHistory } from '@src/main/adapters/app-data/native-history'
import { access, readFile, readdir, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { contextStore } from '@src/main/adapters/ollama/context-store'
import { ollamaHttp } from '@src/main/adapters/ollama/http'
import { ollamaProvider } from '@src/main/adapters/ollama/provider'
import { environmentFiles } from '@src/main/adapters/node-files/text-files'
import { createToolRegistry, ownTools } from '@src/main/local-agent'
import { createSessionOwnership } from '@src/main/providers'
import { createNativeSessions } from '@src/main/sessions'
import type { TextSearch } from '@src/main/ports/text-search'
import { fakeNativeFolders } from '@tests/fakes/native-folders'
import { nativeAppData } from '@tests/fakes/native-app-data'
import { chatLines } from '@tests/fakes/ollama-server'
import { cleanUp, folders, server } from '../adapters/ollama/ollama-harness'

afterEach(cleanUp)

const noSearch: TextSearch = { search: async () => ({ complete: true }) }
const options = { profile: 'approval' as const, effort: null, model: 'qwen3:1.7b' }
const edit = (from: string, to: string) => ({
  lines: chatLines({
    calls: [{ id: `call_${from}`, name: 'edit_file', arguments: { path: 'README.md', old: from, new: to } }]
  })
})

/** Der ganze Weg: Sessions des Hauptprozesses, der Adapter gegen den Fake-Server, die echten eigenen Werkzeuge. */
async function parts() {
  let step = 0
  const fake = await server({
    // Je Lauf erst eine Änderung, dann die Antwort: alt → mitte, danach mitte → neu.
    script: () => {
      step++
      if (step === 1) return edit('alt', 'mitte')
      if (step === 3) return edit('mitte', 'neu')
      return { lines: chatLines({ text: ['Erledigt.'] }) }
    }
  })
  const { data, cwd } = await folders()
  await writeFile(join(cwd, 'README.md'), 'alt\n')
  const ollama = ollamaProvider({
    api: ollamaHttp(() => fake.port),
    installed: async () => true,
    chat: {
      store: contextStore(data),
      files: environmentFiles,
      tools: async () => createToolRegistry(ownTools({ files: environmentFiles, search: noSearch })),
      contextLength: () => 8192
    }
  })
  const appData = nativeAppData()
  const sessions = createNativeSessions(
    jsonNativeHistory(appData),
    ollama.instance.native!,
    fakeNativeFolders(),
    environmentFiles,
    undefined,
    createSessionOwnership()
  )
  return { sessions, appData, cwd, data, ollama }
}

async function setup() {
  const { sessions, cwd, data, ollama } = await parts()
  const opened = await sessions.open(cwd)
  if ('reason' in opened) throw new Error(opened.reason)
  const { sessionId, threadId } = opened.value.snapshot
  const found = sessions.find(cwd, sessionId)
  if ('reason' in found) throw new Error(found.reason)
  return { sessions, item: found.value, cwd, data, sessionId, threadId, ollama }
}

const free = (item: Awaited<ReturnType<typeof setup>>['item']) =>
  vi.waitFor(() => expect(item.snapshot.phase).toBe('free'), { timeout: 5000 })
const pending = (item: Awaited<ReturnType<typeof setup>>['item']) =>
  vi.waitFor(
    () => {
      const state = item.snapshot
      if (state.phase !== 'active' || !state.pending[0]) throw new Error('keine Anfrage')
      return { runId: state.runId, request: state.pending[0] }
    },
    { timeout: 5000 }
  )

describe('Ollama in den nativen Sessions', () => {
  it('erlaubt eine Änderung für die Session; die nächste läuft über dieselbe Prüfung ohne Klick (07)', async () => {
    const { item, cwd, sessionId } = await setup()
    expect(
      await item.start({ commandId: 'eins', sessionId, prompt: 'Ändere', references: [], options })
    ).toHaveProperty('value')
    const { runId, request } = await pending(item)
    expect(request).toMatchObject({ kind: 'file', subject: 'README.md', change: { operation: 'edit' } })
    expect(await item.answer({ sessionId, runId, ...request, decision: 'approve-session' })).toEqual({ value: true })
    await free(item)
    expect(await readFile(join(cwd, 'README.md'), 'utf8')).toBe('mitte\n')
    expect(item.grants()).toEqual([{ kind: 'file' }])
    await item.start({ commandId: 'zwei', sessionId, prompt: 'Weiter', references: [], options })
    await vi.waitFor(async () => expect(await readFile(join(cwd, 'README.md'), 'utf8')).toBe('neu\n'), {
      timeout: 5000
    })
    await free(item)
    const decisions = item.entry.conversation.history.flatMap((turn) =>
      turn.events.flatMap((event) => (event.kind === 'resolved' ? [event.decision] : []))
    )
    expect(decisions).toEqual(['approve-session', 'approve-session'])
    expect(item.snapshot.lastRun?.result).toEqual({ kind: 'completed' })
  })

  it('nimmt einen zweiten Auftrag während des Laufs nicht an (ein Schreiber)', async () => {
    const { item, sessionId } = await setup()
    const first = item.start({ commandId: 'eins', sessionId, prompt: 'Ändere', references: [], options })
    const second = item.start({ commandId: 'zwei', sessionId, prompt: 'Auch', references: [], options })
    expect(await second).toEqual({ reason: 'busy' })
    expect(await first).toHaveProperty('value')
    const { runId, request } = await pending(item)
    await item.answer({ sessionId, runId, ...request, decision: 'deny' })
    await free(item)
  })

  it('löscht mit dem Verlauf der Session ihre Kontextdatei (G10)', async () => {
    const { sessions, item, cwd, data, threadId, sessionId } = await setup()
    const file = join(data, `${threadId}.json`)
    await access(file)
    expect(await item.close()).toEqual({ value: true })
    expect(sessions.deleteHistory(cwd, sessionId)).toEqual({ value: true })
    await vi.waitFor(() =>
      access(file).then(
        () => Promise.reject(new Error('noch da')),
        () => undefined
      )
    )
  })

  it('löscht die Kontextdatei, wenn das Anlegen der Session nicht gespeichert werden kann (G10)', async () => {
    const { sessions, appData, cwd, data } = await parts()
    vi.spyOn(appData, 'update').mockImplementationOnce(() => {
      throw Error('Fehler')
    })
    expect(await sessions.open(cwd)).toEqual({ reason: 'storage' })
    await vi.waitFor(async () => expect(await readdir(data)).toEqual([]))
  })
})
