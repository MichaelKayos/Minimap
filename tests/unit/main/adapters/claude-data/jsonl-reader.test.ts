import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterAll, describe, expect, it } from 'vitest'
import lines from '../../../../../src/main/adapters/claude-data/fixtures/lines.json'
import { readTranscriptSummary, summarizeTranscript } from '../../../../../src/main/adapters/claude-data/jsonl-reader'

const transcript = (...entries: string[]): string => entries.join('\n') + '\n'

describe('Model und letzte Nachricht', () => {
  it('liest beides aus einer Antwort des Models', () => {
    expect(summarizeTranscript(transcript(lines.userString, lines.assistantText))).toEqual({
      model: 'claude-opus-5-5',
      origin: 'app',
      lastMessage: 'Ich habe die Datei gelesen. Der Test ist grün.',
      recentMessages: ['Bitte lies die Datei.', 'Ich habe die Datei gelesen. Der Test ist grün.']
    })
  })
})

describe('Fehlertoleranz', () => {
  it('übergeht kaputte, unbekannte und halb geschriebene Zeilen', () => {
    const text = transcript(
      lines.assistantText,
      'kein JSON',
      'null',
      '[1,2]',
      '"nur Text"',
      '',
      '{"type":"etwas-neues","message":{"content":"nicht zeigen"}}',
      '{"type":"user"}',
      '{"type":"user","message":null}',
      '{"type":"user","message":{"content":42}}',
      '{"type":"user","message":{"content":[null,7,{"type":"text"},{"type":"text","text":5}]}}',
      '{"type":"assistant","message":{"model":123,"content":{}}}',
      lines.systemLine,
      lines.customTitle,
      lines.queueOperation
    ) + lines.userString.slice(0, 80)

    expect(summarizeTranscript(text)).toEqual({
      model: 'claude-opus-5-5',
      origin: 'app',
      lastMessage: 'Ich habe die Datei gelesen. Der Test ist grün.',
      recentMessages: ['Ich habe die Datei gelesen. Der Test ist grün.']
    })
  })

  it('lässt fehlende Angaben weg', () => {
    expect(summarizeTranscript('')).toEqual({})
    expect(summarizeTranscript(transcript(lines.userString))).toEqual({
      origin: 'app',
      lastMessage: 'Bitte lies die Datei.',
      recentMessages: ['Bitte lies die Datei.']
    })
    expect(summarizeTranscript(transcript(lines.assistantToolUse))).toEqual({
      model: 'claude-opus-5-5',
      origin: 'app'
    })
  })
})

describe('Herkunft', () => {
  const from = (line: string, entrypoint: string | undefined): string => {
    const entry = JSON.parse(line) as Record<string, unknown>
    entry.entrypoint = entrypoint
    return JSON.stringify(entry)
  }
  const originOf = (...entries: string[]) => summarizeTranscript(transcript(...entries)).origin

  it('liest sie aus dem entrypoint', () => {
    expect(originOf(from(lines.userString, 'claude-desktop'))).toBe('app')
    expect(originOf(from(lines.userString, 'claude-desktop-3p'))).toBe('app')
    expect(originOf(from(lines.userString, 'claude-vscode'))).toBe('vscode')
    expect(originOf(from(lines.userString, 'cli'))).toBe('cli')
  })

  it('wertet jeden anderen Wert als CLI', () => {
    expect(originOf(from(lines.userString, 'sdk-ts'))).toBe('cli')
  })

  it('fehlt ohne entrypoint oder mit leerem', () => {
    expect(originOf(from(lines.userString, undefined))).toBeUndefined()
    expect(originOf(from(lines.userString, ''))).toBeUndefined()
    expect(originOf(lines.customTitle)).toBeUndefined()
    expect(originOf('{"type":"user","entrypoint":42,"message":{"content":"x"}}')).toBeUndefined()
  })

  it('gilt aus der jüngsten Zeile, die sie nennt', () => {
    expect(
      originOf(from(lines.userString, 'cli'), from(lines.assistantText, 'claude-vscode'))
    ).toBe('vscode')
  })
})

describe('Weitergeführt unter neuer ID', () => {
  // So endet ein Transkript nach `/bg` oder `←`.
  const successor = '00000000-0000-4000-8000-000000000002'
  const continuedIn = (...entries: string[]): string | undefined =>
    summarizeTranscript(transcript(...entries)).continuedIn

  it('nennt die neue ID, auch wenn danach noch Verwaltungszeilen folgen', () => {
    expect(
      continuedIn(lines.userString, lines.assistantText, lines.continuedIn, lines.customTitle)
    ).toBe(successor)
  })

  it('fehlt ohne diese Zeile', () => {
    expect(continuedIn(lines.userString, lines.assistantText)).toBeUndefined()
  })

  it('gilt nicht mehr, sobald danach wieder jemand spricht', () => {
    expect(continuedIn(lines.continuedIn, lines.userString)).toBeUndefined()
    expect(continuedIn(lines.continuedIn, lines.assistantToolUse)).toBeUndefined()
  })

  it('gilt weiter nach Zeilen, die niemand gesprochen hat', () => {
    expect(
      continuedIn(
        lines.continuedIn,
        lines.metaLine,
        lines.userToolResult,
        lines.localCommandStdout,
        lines.interrupted,
        lines.systemLine
      )
    ).toBe(successor)
  })

  it('übergeht eine kaputte Angabe', () => {
    expect(continuedIn('{"type":"continued-in"}')).toBeUndefined()
    expect(continuedIn('{"type":"continued-in","continuedInSessionId":7}')).toBeUndefined()
    expect(continuedIn('{"type":"continued-in","continuedInSessionId":""}')).toBeUndefined()
  })
})

describe('Was als letzte Nachricht zählt', () => {
  const messageAfterAnswer = (line: string): string | undefined =>
    summarizeTranscript(transcript(lines.assistantText, line)).lastMessage
  const answer = 'Ich habe die Datei gelesen. Der Test ist grün.'

  it('eine Eingabe des Nutzers, als Text oder als Textblock', () => {
    expect(messageAfterAnswer(lines.userString)).toBe('Bitte lies die Datei.')
    expect(messageAfterAnswer(lines.userTextBlock)).toBe('Und jetzt die Tests.')
  })

  it.each([
    'assistantThinking',
    'assistantToolUse',
    'userToolResult',
    'metaLine',
    'peerMessage',
    'taskNotification',
    'localCommandCaveat',
    'localCommandStdout',
    'systemReminder',
    'interrupted',
    'systemLine'
  ] as const)('nicht: %s', (name) => {
    expect(messageAfterAnswer(lines[name])).toBe(answer)
  })

  it('nicht: Zeilen aus Subagents und Zusammenfassungen', () => {
    for (const flag of ['isSidechain', 'isCompactSummary', 'isVisibleInTranscriptOnly']) {
      const line = JSON.stringify({ ...JSON.parse(lines.userString), [flag]: true })
      expect(messageAfterAnswer(line)).toBe(answer)
    }
  })

  it('ein Slash-Befehl so, wie er getippt wurde', () => {
    expect(messageAfterAnswer(lines.slashCommand)).toBe('/mein-plugin:planen das Raster')
  })

  it('ein Shell-Befehl mit „!“, ohne seine Ausgabe', () => {
    expect(messageAfterAnswer(lines.bashInput)).toBe('! git status')
  })

  it('der Text um eine eingeschobene Erinnerung, ohne die Erinnerung', () => {
    const line = JSON.stringify({
      type: 'user',
      message: { content: '<system-reminder>\nintern\n</system-reminder>\nWeiter bitte.' }
    })
    expect(messageAfterAnswer(line)).toBe('Weiter bitte.')
  })

  it('spitze Klammern, die der Nutzer selbst tippt', () => {
    const line = JSON.stringify({ type: 'user', message: { content: '<div> ist leer' } })
    expect(messageAfterAnswer(line)).toBe('<div> ist leer')
  })

  it('kürzt sehr lange Nachrichten', () => {
    const line = JSON.stringify({ type: 'user', message: { content: 'a'.repeat(5000) } })
    expect(messageAfterAnswer(line)).toBe('a'.repeat(300) + '…')
  })
})

describe('Model', () => {
  it('kommt aus der letzten echten Antwort, nicht aus einer erzeugten Zeile', () => {
    const synthetic = JSON.stringify({
      type: 'assistant',
      message: { model: '<synthetic>', content: [{ type: 'text', text: 'API Error: 500' }] }
    })
    expect(summarizeTranscript(transcript(lines.assistantText, synthetic))).toEqual({
      model: 'claude-opus-5-5',
      origin: 'app',
      lastMessage: 'API Error: 500',
      recentMessages: ['Ich habe die Datei gelesen. Der Test ist grün.', 'API Error: 500']
    })
  })

  it('wechselt mit dem Model der Session', () => {
    const later = JSON.stringify({
      type: 'assistant',
      message: { model: 'claude-sonnet-5-5', content: [] }
    })
    expect(summarizeTranscript(transcript(lines.assistantText, later)).model).toBe(
      'claude-sonnet-5-5'
    )
  })
})

describe('Aus der Datei lesen', () => {
  const folder = mkdtempSync(join(tmpdir(), 'minimap-jsonl-'))
  afterAll(() => rmSync(folder, { recursive: true, force: true }))

  const fileWith = (name: string, text: string): string => {
    const file = join(folder, name)
    writeFileSync(file, text)
    return file
  }
  const expected = {
    model: 'claude-opus-5-5',
    origin: 'app',
    lastMessage: 'Ich habe die Datei gelesen. Der Test ist grün.',
    recentMessages: ['Ich habe die Datei gelesen. Der Test ist grün.']
  }

  it('liest eine kurze Datei', async () => {
    const file = fileWith('kurz.jsonl', transcript(lines.assistantText))
    expect(await readTranscriptSummary(file)).toEqual(expected)
  })

  it('findet die Angaben auch weit vor dem Ende einer großen Datei', async () => {
    const big = JSON.stringify({
      type: 'user',
      message: { content: [{ type: 'tool_result', content: 'ä'.repeat(200_000) }] }
    })
    const filler = Array<string>(2000).fill(lines.userToolResult)
    const file = fileWith('lang.jsonl', transcript(lines.assistantText, big, ...filler, big))
    expect(await readTranscriptSummary(file)).toEqual(expected)
  })

  it('liefert nichts, wenn die Datei fehlt oder leer ist', async () => {
    expect(await readTranscriptSummary(join(folder, 'fehlt.jsonl'))).toEqual({})
    expect(await readTranscriptSummary(fileWith('leer.jsonl', ''))).toEqual({})
    expect(await readTranscriptSummary(folder)).toEqual({})
  })
})
