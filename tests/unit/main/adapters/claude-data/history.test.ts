import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterAll, describe, expect, it } from 'vitest'
import lines from '../../../../../src/main/adapters/claude-data/fixtures/lines.json'
import { readHistory, readHistoryFile } from '../../../../../src/main/adapters/claude-data/history'
import { summarizeTranscript } from '../../../../../src/main/adapters/claude-data/jsonl-reader'

const transcript = (...entries: string[]): string => entries.join('\n') + '\n'
const historyOf = (...entries: string[]): ReturnType<typeof readHistory> =>
  readHistory(transcript(...entries))
const withBlocks = (blocks: unknown[]): string =>
  JSON.stringify({ type: 'assistant', message: { model: 'm', content: blocks } })

describe('Verlauf', () => {
  it('zeigt Eingaben und Antworten im Klartext, in der Reihenfolge der Datei', () => {
    expect(historyOf(lines.userString, lines.assistantText, lines.userTextBlock)).toEqual([
      { kind: 'message', role: 'user', text: 'Bitte lies die Datei.' },
      {
        kind: 'message',
        role: 'assistant',
        text: 'Ich habe die Datei gelesen.\n\nDer Test ist grün.'
      },
      { kind: 'message', role: 'user', text: 'Und jetzt die Tests.' }
    ])
  })

  it('zeigt einen Werkzeug-Aufruf als Zeile mit dem Namen des Werkzeugs', () => {
    expect(historyOf(lines.assistantToolUse)).toEqual([
      { kind: 'tool', name: 'Read', subagent: false }
    ])
  })

  it('zeigt Text und Aufrufe einer Antwort in ihrer Reihenfolge', () => {
    const line = withBlocks([
      { type: 'text', text: 'Ich suche.' },
      { type: 'tool_use', name: 'Grep', input: {} },
      { type: 'text', text: 'Gefunden.' }
    ])
    expect(historyOf(line).map((entry) => entry.kind)).toEqual(['message', 'tool', 'message'])
  })

  it('zeigt einen Subagent aus einer echten Zeile mit seinem Namen', () => {
    expect(historyOf(lines.assistantSubagentCall)).toEqual([
      { kind: 'tool', name: 'Tests schreiben', subagent: true }
    ])
  })

  it('erkennt einen Subagent auch an seinem Typ, wenn das Werkzeug anders heißt', () => {
    const line = withBlocks([
      { type: 'tool_use', name: 'Delegate', input: { subagent_type: 'Explore' } }
    ])
    expect(historyOf(line)).toEqual([{ kind: 'tool', name: 'Explore', subagent: true }])
  })

  it('zeigt einen Subagent ohne Beschreibung mit Typ oder Werkzeugnamen', () => {
    const line = withBlocks([
      {
        type: 'tool_use',
        name: 'Agent',
        input: { description: 'Tests schreiben', subagent_type: 'x' }
      },
      { type: 'tool_use', name: 'Task', input: { subagent_type: 'Explore' } },
      { type: 'tool_use', name: 'Agent', input: {} }
    ])
    expect(historyOf(line)).toEqual([
      { kind: 'tool', name: 'Tests schreiben', subagent: true },
      { kind: 'tool', name: 'Explore', subagent: true },
      { kind: 'tool', name: 'Agent', subagent: true }
    ])
  })

  it.each([
    'assistantThinking',
    'userToolResult',
    'metaLine',
    'peerMessage',
    'taskNotification',
    'localCommandCaveat',
    'systemReminder',
    'interrupted',
    'systemLine',
    'customTitle',
    'queueOperation'
  ] as const)('lässt aus: %s', (name) => {
    expect(historyOf(lines[name])).toEqual([])
  })

  it('zeigt einen Slash-Befehl so, wie er getippt wurde', () => {
    expect(historyOf(lines.slashCommand)).toEqual([
      { kind: 'message', role: 'user', text: '/mein-plugin:planen das Raster' }
    ])
  })

  it('übergeht kaputte Zeilen und Werkzeug-Blöcke ohne Namen', () => {
    const line = withBlocks([null, 5, { type: 'tool_use' }, { type: 'tool_use', name: 7 }])
    expect(historyOf('kein JSON', line, '{"type":"user","message":null}')).toEqual([])
  })

  it('kürzt nichts', () => {
    const line = JSON.stringify({ type: 'user', message: { content: 'a'.repeat(5000) } })
    expect(historyOf(line)[0]).toEqual({ kind: 'message', role: 'user', text: 'a'.repeat(5000) })
  })
})

describe('Letzte Zeilen für die Kachel', () => {
  it('sind die letzten Nachrichten, die älteste zuerst', () => {
    const { recentMessages } = summarizeTranscript(
      transcript(
        lines.userString,
        lines.assistantText,
        lines.assistantToolUse,
        lines.userTextBlock
      )
    )
    expect(recentMessages).toEqual([
      'Bitte lies die Datei.',
      'Ich habe die Datei gelesen. Der Test ist grün.',
      'Und jetzt die Tests.'
    ])
  })

  it('sind höchstens sechs', () => {
    const many = Array.from({ length: 10 }, (_, i) =>
      JSON.stringify({ type: 'user', message: { content: `Nachricht ${i}` } })
    )
    const { recentMessages } = summarizeTranscript(transcript(...many))
    expect(recentMessages).toHaveLength(6)
    expect(recentMessages?.at(-1)).toBe('Nachricht 9')
  })
})

describe('Verlauf aus der Datei', () => {
  const folder = mkdtempSync(join(tmpdir(), 'minimap-chat-'))
  afterAll(() => rmSync(folder, { recursive: true, force: true }))

  it('liest die ganze Datei, und nichts bei einer fehlenden', async () => {
    const file = join(folder, 'chat.jsonl')
    writeFileSync(file, transcript(lines.userString, lines.assistantText))
    expect(await readHistoryFile(file)).toHaveLength(2)
    expect(await readHistoryFile(join(folder, 'fehlt.jsonl'))).toEqual([])
  })
})
