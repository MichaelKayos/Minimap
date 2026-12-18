import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { Failed } from '@src/shared/failure'
import {
  inspectTranscript,
  parseTranscriptEntries,
  stripUserRequestTags,
  watchGeminiTranscripts
} from '@src/main/adapters/gemini-provider/transcript'
import { fakeFileWatcher } from '@tests/fakes/file-watcher'
import { sid } from '@tests/fakes/session-id'

const SAMPLE_TRANSCRIPT = [
  JSON.stringify({
    step_index: 0,
    source: 'USER_EXPLICIT',
    type: 'USER_INPUT',
    status: 'DONE',
    created_at: '2026-12-14T13:00:00.000Z',
    content: '<USER_REQUEST>\nBitte prüfe den Build.\n</USER_REQUEST>'
  }),
  '{kaputte json zeile',
  JSON.stringify({
    step_index: 1,
    source: 'MODEL',
    type: 'PLANNER_RESPONSE',
    status: 'DONE',
    created_at: '2026-12-14T13:00:05.000Z',
    model: 'gemini-4-neon-high',
    thinking: 'Interner Gedankengang, der nicht angezeigt werden soll.',
    content: 'Ich schaue mir die Tests an.',
    tool_calls: [{ name: 'run_command', args: { CommandLine: 'npm test' } }, { invalid: true }]
  }),
  JSON.stringify({
    step_index: 2,
    source: 'TOOL',
    type: 'GENERIC',
    status: 'DONE',
    created_at: '2026-12-14T13:00:08.000Z',
    content: 'Rohe Tool-Ausgabe'
  }),
  JSON.stringify({
    step_index: 3,
    source: 'MODEL',
    type: 'PLANNER_RESPONSE',
    status: 'DONE',
    created_at: '2026-12-14T13:00:10.000Z',
    model: 'gemini-4-neon-high',
    content: 'Alle Tests sind grün.'
  })
].join('\n')

describe('gemini-provider transcript', () => {
  const tempDirs: string[] = []

  afterEach(async () => {
    await Promise.all(tempDirs.splice(0).map((dir) => rm(dir, { recursive: true, force: true })))
  })

  it('entfernt <USER_REQUEST>-Tags sauber', () => {
    expect(stripUserRequestTags('<USER_REQUEST>\nHallo Welt\n</USER_REQUEST>')).toBe('Hallo Welt')
    expect(stripUserRequestTags('Ohne Tags')).toBe('Ohne Tags')
  })

  it('wandelt transcript.jsonl in HistoryEntry[] um und ignoriert thinking, GENERIC und kaputte Zeilen', () => {
    const entries = parseTranscriptEntries(SAMPLE_TRANSCRIPT)
    expect(entries).toEqual([
      { kind: 'message', role: 'user', text: 'Bitte prüfe den Build.' },
      { kind: 'message', role: 'assistant', text: 'Ich schaue mir die Tests an.' },
      { kind: 'tool', name: 'run_command', subagent: false },
      { kind: 'message', role: 'assistant', text: 'Alle Tests sind grün.' }
    ])
  })

  it('ermittelt Modell, letzte Nachricht und Status (ready, running, needs-you)', () => {
    const ready = inspectTranscript(SAMPLE_TRANSCRIPT)
    expect(ready.summary.model).toBe('gemini-4-neon-high')
    expect(ready.summary.lastMessage).toBe('Alle Tests sind grün.')
    expect(ready.summary.recentMessages).toEqual([
      'Bitte prüfe den Build.',
      'Ich schaue mir die Tests an.',
      'Alle Tests sind grün.'
    ])
    expect(ready.status).toBe('ready')

    const running = inspectTranscript(
      JSON.stringify({
        type: 'USER_INPUT',
        status: 'DONE',
        created_at: '2026-12-14T13:01:00.000Z',
        content: '<USER_REQUEST>Noch eine Frage</USER_REQUEST>'
      })
    )
    expect(running.status).toBe('running')

    const needsYou = inspectTranscript(
      JSON.stringify({
        type: 'PLANNER_RESPONSE',
        status: 'DONE',
        created_at: '2026-12-14T13:02:00.000Z',
        model: 'gemini-4-hydrogen-low',
        content: 'Welches Ziel?',
        tool_calls: [{ name: 'ask_question', args: {} }]
      })
    )
    expect(needsYou.status).toBe('needs-you')
  })

  it('beobachtet transcript.jsonl über FileWatcher und meldet Änderungen', async () => {
    const dir = await mkdtemp(join(tmpdir(), 'minimap-agy-watch-'))
    tempDirs.push(dir)

    const sessionId = sid('4b8bd2e2-ffdc-450c-b141-053dd203c54b')
    const logsDir = join(dir, 'brain', sessionId, '.system_generated', 'logs')
    await mkdir(logsDir, { recursive: true })
    const transcriptFile = join(logsDir, 'transcript.jsonl')
    await writeFile(transcriptFile, SAMPLE_TRANSCRIPT)

    const watcher = fakeFileWatcher()
    const changed = vi.fn()
    const index = await watchGeminiTranscripts(dir, watcher, changed)

    await expect(index.canReadSingle(sessionId)).resolves.toBe(true)
    const history = await index.historyOf(sessionId)
    expect(history).toHaveLength(4)

    const summary = await index.summaryOf(sessionId)
    expect(summary.model).toBe('gemini-4-neon-high')
    expect(summary.lastMessage).toBe('Alle Tests sind grün.')

    const watch = watcher.at(join(dir, 'brain'))
    expect(watch).toBeDefined()
    watch?.touch(join(sessionId, '.system_generated', 'logs', 'transcript.jsonl'))

    // Kurz auf asynchrone Stat-Prüfung warten
    await new Promise((resolve) => setTimeout(resolve, 20))
    expect(changed).toHaveBeenCalledWith({ sessionId, kind: 'append' })

    index.close()
    expect(watch?.closed).toBe(true)
  })

  it('prüft authorize vor dem Lesen von historyOf und lässt unbekannte Sessions leer durch', async () => {
    const dir = await mkdtemp(join(tmpdir(), 'minimap-agy-auth-'))
    tempDirs.push(dir)

    const knownId = sid('4b8bd2e2-ffdc-450c-b141-053dd203c54b')
    const missingId = sid('aaaaaaaa-ffdc-450c-b141-053dd203c54b')
    const logsDir = join(dir, 'brain', knownId, '.system_generated', 'logs')
    await mkdir(logsDir, { recursive: true })
    await writeFile(join(logsDir, 'transcript.jsonl'), SAMPLE_TRANSCRIPT)

    const index = await watchGeminiTranscripts(dir, fakeFileWatcher(), vi.fn())
    const deny = vi.fn(async () => {
      throw new Failed('gone', 'denied')
    })

    await expect(index.historyOf(missingId, deny)).resolves.toEqual([])
    expect(deny).not.toHaveBeenCalled()

    await expect(index.historyOf(knownId, deny)).rejects.toThrow(Failed)
    expect(deny).toHaveBeenCalledOnce()

    index.close()
  })
})
