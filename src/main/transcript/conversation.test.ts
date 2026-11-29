import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterAll, describe, expect, it } from 'vitest'
import lines from './fixtures/lines.json'
import { readConversation, readConversationFile, summarizeTranscript } from './jsonl-reader'

const transcript = (...entries: string[]): string => entries.join('\n') + '\n'
const asChat = (...entries: string[]): ReturnType<typeof readConversation> =>
  readConversation(transcript(...entries))
const withBlocks = (blocks: unknown[]): string =>
  JSON.stringify({ type: 'assistant', message: { model: 'm', content: blocks } })

describe('Verlauf als Chat', () => {
  it('zeigt Eingaben und Antworten im Klartext, in der Reihenfolge der Datei', () => {
    expect(asChat(lines.userString, lines.assistantText, lines.userTextBlock)).toEqual([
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
    expect(asChat(lines.assistantToolUse)).toEqual([
      { kind: 'tool', name: 'Read', subagent: false }
    ])
  })

  it('zeigt Text und Aufrufe einer Antwort in ihrer Reihenfolge', () => {
    const line = withBlocks([
      { type: 'text', text: 'Ich suche.' },
      { type: 'tool_use', name: 'Grep', input: {} },
      { type: 'text', text: 'Gefunden.' }
    ])
    expect(asChat(line).map((entry) => entry.kind)).toEqual(['message', 'tool', 'message'])
  })

  it('zeigt einen Subagent als Zeile mit seinem Namen', () => {
    const line = withBlocks([
      {
        type: 'tool_use',
        name: 'Agent',
        input: { description: 'Tests schreiben', subagent_type: 'x' }
      },
      { type: 'tool_use', name: 'Task', input: { subagent_type: 'Explore' } },
      { type: 'tool_use', name: 'Agent', input: {} }
    ])
    expect(asChat(line)).toEqual([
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
    expect(asChat(lines[name])).toEqual([])
  })

  it('zeigt einen Slash-Befehl so, wie er getippt wurde', () => {
    expect(asChat(lines.slashCommand)).toEqual([
      { kind: 'message', role: 'user', text: '/mein-plugin:planen das Raster' }
    ])
  })

  it('übergeht kaputte Zeilen und Werkzeug-Blöcke ohne Namen', () => {
    const line = withBlocks([null, 5, { type: 'tool_use' }, { type: 'tool_use', name: 7 }])
    expect(asChat('kein JSON', line, '{"type":"user","message":null}')).toEqual([])
  })

  it('kürzt nichts', () => {
    const line = JSON.stringify({ type: 'user', message: { content: 'a'.repeat(5000) } })
    expect(asChat(line)[0]).toEqual({ kind: 'message', role: 'user', text: 'a'.repeat(5000) })
  })
})

describe('Letzte Zeilen für die Kachel', () => {
  it('sind die letzten Nachrichten, die älteste zuerst', () => {
    const { recent } = summarizeTranscript(
      transcript(
        lines.userString,
        lines.assistantText,
        lines.assistantToolUse,
        lines.userTextBlock
      )
    )
    expect(recent).toEqual([
      'Bitte lies die Datei.',
      'Ich habe die Datei gelesen. Der Test ist grün.',
      'Und jetzt die Tests.'
    ])
  })

  it('sind höchstens sechs', () => {
    const many = Array.from({ length: 10 }, (_, i) =>
      JSON.stringify({ type: 'user', message: { content: `Nachricht ${i}` } })
    )
    const { recent } = summarizeTranscript(transcript(...many))
    expect(recent).toHaveLength(6)
    expect(recent?.at(-1)).toBe('Nachricht 9')
  })
})

describe('Verlauf aus der Datei', () => {
  const folder = mkdtempSync(join(tmpdir(), 'minimap-chat-'))
  afterAll(() => rmSync(folder, { recursive: true, force: true }))

  it('liest die ganze Datei, und nichts bei einer fehlenden', async () => {
    const file = join(folder, 'chat.jsonl')
    writeFileSync(file, transcript(lines.userString, lines.assistantText))
    expect(await readConversationFile(file)).toHaveLength(2)
    expect(await readConversationFile(join(folder, 'fehlt.jsonl'))).toEqual([])
  })
})
