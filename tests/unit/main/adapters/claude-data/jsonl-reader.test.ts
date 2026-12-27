import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterAll, describe, expect, it } from 'vitest'
import summaryCases from '@fixtures/claude-data/expected/summary.json'
import lines from '@fixtures/claude-data/lines.json'
import {
  readTranscriptJob,
  readTranscriptSummary,
  summarizeTranscript
} from '@src/main/adapters/claude-data/jsonl-reader'

const transcript = (...entries: string[]): string => entries.join('\n') + '\n'

/** Zeilen aus `lines.json` und die erwartete Zusammenfassung (`fixtures/claude-data/expected/summary.json`). */
interface SummaryCase {
  name: string
  lines: (keyof typeof lines)[]
  expected: ReturnType<typeof summarizeTranscript>
}

describe('Model, letzte Nachricht und Weiterführung', () => {
  it.each(summaryCases as SummaryCase[])('$name', ({ lines: keys, expected }) => {
    expect(summarizeTranscript(transcript(...keys.map((key) => lines[key])))).toEqual(expected)
  })
})

describe('Fehlertoleranz', () => {
  it('übergeht kaputte, unbekannte und halb geschriebene Zeilen', () => {
    const text =
      transcript(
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
      lastMessageAt: Date.parse('2026-11-28T18:18:47.293Z'),
      recentMessages: ['Ich habe die Datei gelesen. Der Test ist grün.']
    })
  })

  it('lässt fehlende Angaben weg', () => {
    expect(summarizeTranscript('')).toEqual({})
  })
})

describe('Herkunft', () => {
  const from = (line: string, entrypoint: string | undefined): string => {
    const entry = JSON.parse(line) as Record<string, unknown>
    entry['entrypoint'] = entrypoint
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
    expect(originOf(from(lines.userString, 'cli'), from(lines.assistantText, 'claude-vscode'))).toBe('vscode')
  })
})

describe('Weitergeführt unter neuer ID', () => {
  // So endet ein Transkript nach `/bg` oder `←`; die Fälle mit gültiger Angabe stehen in `expected/summary.json`.
  const continuedIn = (...entries: string[]): string | undefined =>
    summarizeTranscript(transcript(...entries)).continuedIn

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
      lastMessageAt: Date.parse('2026-11-28T18:18:47.293Z'),
      recentMessages: ['Ich habe die Datei gelesen. Der Test ist grün.', 'API Error: 500']
    })
  })

  it('wechselt mit dem Model der Session', () => {
    const later = JSON.stringify({
      type: 'assistant',
      message: { model: 'claude-sonnet-5-5', content: [] }
    })
    expect(summarizeTranscript(transcript(lines.assistantText, later)).model).toBe('claude-sonnet-5-5')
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
    lastMessageAt: Date.parse('2026-11-28T18:18:47.293Z'),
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
    expect(await readTranscriptSummary(file)).toEqual({
      ...expected,
      lastMessageAt: Date.parse('2026-11-28T18:18:32.011Z')
    })
  })

  it('liefert nichts, wenn die Datei fehlt oder leer ist', async () => {
    expect(await readTranscriptSummary(join(folder, 'fehlt.jsonl'))).toEqual({})
    expect(await readTranscriptSummary(fileWith('leer.jsonl', ''))).toEqual({})
    expect(await readTranscriptSummary(folder)).toEqual({})
  })
})

describe('Job einer Session im Hintergrund', () => {
  const folder = mkdtempSync(join(tmpdir(), 'minimap-job-'))
  afterAll(() => rmSync(folder, { recursive: true, force: true }))
  const write = (name: string, ...entries: object[]): string => {
    const file = join(folder, name)
    writeFileSync(file, transcript(...entries.map((entry) => JSON.stringify(entry))))
    return file
  }
  const snapshot = (path: string) => ({
    type: 'attachment',
    sessionKind: 'bg',
    attachment: {
      type: 'prompt_snapshot',
      systemPrompt: [`Use \`$CLAUDE_JOB_DIR/tmp\` (\`${path}\`) for temporary files.`]
    }
  })
  const answer = {
    type: 'assistant',
    sessionKind: 'bg',
    message: { role: 'assistant', content: [{ type: 'text', text: 'Fertig.' }] }
  }

  it('liest ihn aus dem Prompt-Schnappschuss, auch mit Windows-Pfad', async () => {
    expect(await readTranscriptJob(write('mac.jsonl', snapshot('/Users/a/.claude/jobs/3BCD584A/tmp'), answer))).toEqual(
      { job: '3bcd584a', settled: true }
    )
    expect(await readTranscriptJob(write('win.jsonl', snapshot('C:\\Users\\a\\.claude\\jobs\\0b2bcfa8\\tmp')))).toEqual(
      { job: '0b2bcfa8', settled: true }
    )
  })

  it('sucht nach der ersten Antwort nicht weiter, liest aber eine halb geschriebene Datei neu', async () => {
    expect(await readTranscriptJob(write('ohne.jsonl', answer, snapshot('/x/jobs/3bcd584a/tmp')))).toEqual({
      settled: true
    })
    expect(
      await readTranscriptJob(write('anfang.jsonl', { type: 'user', message: { role: 'user', content: 'Hallo' } }))
    ).toEqual({ settled: false })
  })

  it('erkennt Zeilen aus dem Hintergrund', () => {
    expect(summarizeTranscript(transcript(JSON.stringify(answer))).background).toBe(true)
    expect(
      summarizeTranscript(transcript(JSON.stringify({ ...answer, sessionKind: undefined }))).background
    ).toBeUndefined()
  })
})

describe('Zeit des letzten Beitrags (workflows/74)', () => {
  it('zählt nur, was Mensch oder Agent sagten, nicht die eigene Zusammenfassung von Claude Code', () => {
    const recap = JSON.stringify({ type: 'system', subtype: 'away_summary', timestamp: '2026-11-28T18:25:00.000Z' })
    const at = (...entries: string[]) => summarizeTranscript(transcript(...entries)).lastMessageAt
    expect(at(lines.assistantText, lines.systemLine, recap)).toBe(Date.parse('2026-11-28T18:18:47.293Z'))
    expect(at(lines.assistantText, recap, lines.userString)).toBe(Date.parse('2026-11-28T18:18:54.059Z'))
  })
})

describe('Abbruch des letzten Zugs (N11)', () => {
  const interrupted = (...entries: string[]): boolean | undefined =>
    summarizeTranscript(transcript(...entries)).lastTurnInterrupted
  const forToolUse = lines.interrupted.replace(
    '[Request interrupted by user]',
    '[Request interrupted by user for tool use]'
  )

  it('endet mit der Marke des Abbruchs, auch nach Zeilen ohne Gespräch', () => {
    expect(interrupted(lines.userString, lines.assistantText, lines.interrupted)).toBe(true)
    expect(interrupted(lines.userString, lines.assistantToolUse, lines.userToolResult, forToolUse)).toBe(true)
    expect(interrupted(lines.userString, lines.interrupted, lines.systemLine, lines.customTitle)).toBe(true)
  })

  it('ein Werkzeug-Ergebnis nach der Marke ändert nichts', () => {
    expect(interrupted(lines.userString, lines.interrupted, lines.userToolResult)).toBe(true)
  })

  it('nicht: danach eine neue Eingabe oder eine Antwort', () => {
    expect(interrupted(lines.interrupted, lines.userString)).toBeUndefined()
    expect(interrupted(lines.interrupted, lines.userString, lines.assistantText)).toBeUndefined()
  })

  it('nicht: ein Lauf, der mit einer Antwort oder einem Werkzeug-Aufruf endet', () => {
    expect(interrupted(lines.userString, lines.assistantText)).toBeUndefined()
    expect(interrupted(lines.userString, lines.assistantToolUse, lines.userToolResult)).toBeUndefined()
  })

  it('nicht: „No response requested.“', () => {
    const noResponse = lines.interrupted.replace('[Request interrupted by user]', 'No response requested.')
    expect(interrupted(lines.userString, noResponse)).toBeUndefined()
  })
})
