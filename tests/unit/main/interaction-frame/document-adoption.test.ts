// Ticket 16: Die beantwortete Fragerunde geht erst nach der Änderungsvorschau in die Feature-Spezifikation. Die
// Vorschau liest nur; eine Änderung der Datei dazwischen verhindert das Schreiben; eine Wiederholung legt keinen
// zweiten Abschnitt an.
import { describe, expect, it } from 'vitest'
import type { GrillingOp } from '@src/shared/interactions/quick/grilling-round'
import { memoryFiles } from '../../../fakes/memory-files'
import { answeredRound, pilot, pilotAnswers } from './adoption-harness'

const ENV = '/projekt'
const SPEC = 'docs/spec.md'
const decoder = new TextDecoder()

async function answered(
  ops: GrillingOp[],
  answers: unknown[],
  files = memoryFiles({ [SPEC]: '# Spezifikation\n\nZiel.\n' })
) {
  const round = await answeredRound(ENV, { path: SPEC }, files, ops, answers)
  const text = () => {
    const bytes = files.contents().get(SPEC)
    return bytes && decoder.decode(bytes)
  }
  return { ...round, files, text }
}

describe('Übernahme der Fragerunde in die Spezifikation', () => {
  it('zeigt die geplante Änderung als Diff und schreibt dabei nichts', async () => {
    const app = await answered(pilot, pilotAnswers)
    const preview = await app.adoption.preview(app.interaction(), 1)
    if ('reason' in preview) throw new Error(preview.reason)
    expect(preview).toMatchObject({ path: SPEC, adopted: false })
    expect(preview.fileVersion).toEqual(expect.any(String))
    const added = preview.diff.hunks.flatMap((hunk) => hunk.lines.filter((line) => line.kind === 'added'))
    expect(added.map((line) => line.text)).toEqual([
      '',
      '<!-- minimap:interaction:i1 -->',
      '## Release planen',
      '',
      '### Annahmen',
      '',
      '- Zielgruppe: Pilotteam',
      '- Rückmeldungen: Agent Inbox',
      '',
      '### Abweichungen',
      '',
      '- Pilotdauer: Zwei Wochen · Empfehlung: Eine Woche · Kommentar: Ferien beachten',
      '<!-- /minimap:interaction:i1 -->'
    ])
    expect(app.text()).toBe('# Spezifikation\n\nZiel.\n')
  })

  it('schreibt nach Bestätigung einmal; eine Wiederholung dupliziert keinen Abschnitt', async () => {
    const app = await answered(pilot, pilotAnswers)
    const preview = await app.adoption.preview(app.interaction(), 1)
    if ('reason' in preview) throw new Error(preview.reason)
    const confirm = { version: 1, fileVersion: preview.fileVersion }
    expect(await app.adoption.adopt(app.interaction(), confirm)).toEqual({ written: true })
    const written = app.text()
    expect(written?.match(/<!-- minimap:interaction:i1 -->/g)).toHaveLength(1)
    // Doppelklick mit dem alten Stand, dann eine neue Vorschau: nichts mehr zu schreiben.
    expect(await app.adoption.adopt(app.interaction(), confirm)).toEqual({ written: false })
    expect(app.text()).toBe(written)
    expect(await app.adoption.preview(app.interaction(), 1)).toMatchObject({ adopted: true, diff: { hunks: [] } })
  })

  it('verweigert das Schreiben, wenn sich die Datei nach der Vorschau änderte', async () => {
    const app = await answered(pilot, pilotAnswers)
    const preview = await app.adoption.preview(app.interaction(), 1)
    if ('reason' in preview) throw new Error(preview.reason)
    await app.files.writeText(ENV as never, SPEC as never, '# Spezifikation\n\nZiel geändert.\n', 'any')
    expect(await app.adoption.adopt(app.interaction(), { version: 1, fileVersion: preview.fileVersion })).toEqual({
      reason: 'conflict',
      path: '/fileVersion'
    })
    expect(app.text()).toBe('# Spezifikation\n\nZiel geändert.\n')
    // Die Antwort bleibt; eine neue Vorschau zeigt den neuen Stand und lässt sich übernehmen.
    const again = await app.adoption.preview(app.interaction(), 1)
    if ('reason' in again) throw new Error(again.reason)
    expect(await app.adoption.adopt(app.interaction(), { version: 1, fileVersion: again.fileVersion })).toEqual({
      written: true
    })
    expect(app.text()).toContain('Ziel geändert.')
  })

  it('legt eine fehlende Spezifikation an, aber nicht, wenn sie inzwischen entstand', async () => {
    const app = await answered(pilot, pilotAnswers, memoryFiles({ 'docs/readme.md': '' }))
    const preview = await app.adoption.preview(app.interaction(), 1)
    expect(preview).toMatchObject({ fileVersion: null, adopted: false })
    await app.files.writeText(ENV as never, SPEC as never, 'Von außen\n', 'absent')
    expect(await app.adoption.adopt(app.interaction(), { version: 1, fileVersion: null })).toMatchObject({
      reason: 'conflict'
    })
    expect(app.text()).toBe('Von außen\n')
  })

  it('übernimmt nach dem Wechsel zu „Alle Nutzer“ weder Pilotdauer noch ihren Kommentar', async () => {
    const switched: GrillingOp[] = [
      ...pilot,
      { op: 'choose', stepId: 'audience', optionId: 'all' },
      { op: 'next', stepId: 'audience' },
      { op: 'choose', stepId: 'start', optionId: 'monday' },
      { op: 'next', stepId: 'start' }
    ]
    const answers = [
      { stepId: 'audience', optionId: 'all' },
      { stepId: 'feedback', optionId: 'inbox' },
      { stepId: 'start', optionId: 'monday' }
    ]
    const app = await answered(switched, answers)
    expect(app.interaction().events[0]?.payload).toEqual({ answers })
    const preview = await app.adoption.preview(app.interaction(), 1)
    if ('reason' in preview) throw new Error(preview.reason)
    const text = preview.diff.hunks.flatMap((hunk) => hunk.lines.map((line) => line.text)).join('\n')
    expect(text).toContain('Starttag: Montag')
    expect(text).not.toContain('Pilotdauer')
    expect(text).not.toContain('Ferien beachten')
  })

  it('bietet ohne gesendete Antwort oder für eine andere Fassung nichts an', async () => {
    const app = await answered([], [])
    expect(app.interaction().state).toBe('pending')
    expect(await app.adoption.preview(app.interaction(), 1)).toEqual({ reason: 'conflict', path: '/version' })
    expect(await app.adoption.preview(app.interaction(), 2)).toEqual({ reason: 'conflict', path: '/version' })
    expect(app.text()).toBe('# Spezifikation\n\nZiel.\n')
  })
})
