/**
 * Kodierer `terminal` (cli-aufrufe/20, ADR 0046): Startprompt als Argument hinter `--` (`claude --bg`, Codex-Terminal),
 * Antwort an Hintergrund-Sessions und Text für die PTY. Ein Schutzsatz für alle Argument-Wege (`USER_TEXT`, P5):
 * Steuerzeichen entfernt, Windows-Zeilenenden zu `\n`, Einzelwortschutz; Überlänge abgelehnt, auch bei der Antwort (Q25).
 */
import { describe, expect, it } from 'vitest'
import { MAX_PROMPT } from '@src/shared/contract/values'
import { measure } from '@src/shared/prompts/clip'
import { backgroundReply, bracketedPaste, ptyText, terminalArgument } from '@src/shared/prompts/encode/terminal'

describe('terminalArgument', () => {
  it('lässt Text mit Leerraum, wie er ist', () => {
    expect(terminalArgument('--model opus bitte')).toEqual({ value: '--model opus bitte' })
    expect(terminalArgument(' Bitte ändere -c x=y 🛠️ ')).toEqual({ value: ' Bitte ändere -c x=y 🛠️ ' })
  })

  it('hängt an ein einzelnes Wort ein Leerzeichen: kein Unterbefehl', () => {
    expect(terminalArgument('update')).toEqual({ value: 'update ' })
    expect(terminalArgument('--help')).toEqual({ value: '--help ' })
  })

  it('entfernt Steuerzeichen und NUL, macht Windows-Zeilenenden zu \\n', () => {
    expect(terminalArgument('\u001b[32mgrün\u001b[0m\r\nweiter\0')).toEqual({ value: '[32mgrün[0m\nweiter' })
  })

  it('ohne Text oder nur aus Leerraum: kein Argument', () => {
    expect(terminalArgument('')).toEqual({ value: '' })
    expect(terminalArgument(' \n ')).toEqual({ value: '' })
    expect(terminalArgument('\0\u001b')).toEqual({ value: '' })
  })

  it('lehnt Überlänge ab, statt zu kürzen', () => {
    expect(terminalArgument('a '.repeat(MAX_PROMPT / 2))).toEqual({ value: 'a '.repeat(MAX_PROMPT / 2) })
    expect(terminalArgument('a '.repeat(MAX_PROMPT / 2) + 'b')).toEqual({ reason: 'too-large' })
    expect(terminalArgument('a'.repeat(MAX_PROMPT))).toEqual({ reason: 'too-large' })
  })
})

describe('backgroundReply', () => {
  it('formt wie jedes Argument', () => {
    expect(backgroundReply('ja')).toEqual({ value: 'ja ' })
    expect(backgroundReply('--etwas\nAntwort')).toEqual({ value: '--etwas\nAntwort' })
    expect(backgroundReply('\u001bok\r\nweiter\0')).toEqual({ value: 'ok\nweiter' })
  })

  it('ohne Text gibt es nichts zu antworten', () => {
    expect(backgroundReply('')).toEqual({ reason: 'empty' })
    expect(backgroundReply(' \n')).toEqual({ reason: 'empty' })
    expect(backgroundReply('\0')).toEqual({ reason: 'empty' })
  })

  it('lehnt über 32 000 Bytes mit too-large ab, statt zu kürzen (Q25)', () => {
    // Genau an der Grenze geht der Text ganz durch, ein Byte darüber wird abgelehnt.
    const exact = 'a '.repeat(16_000)
    expect(measure(exact, 'bytes')).toBe(32_000)
    expect(backgroundReply(exact)).toEqual({ value: exact })
    expect(backgroundReply(exact + 'b')).toEqual({ reason: 'too-large' })
    expect(backgroundReply('Anfang ' + 'x'.repeat(40_000) + ' Ende')).toEqual({ reason: 'too-large' })
  })

  it('ein Mehrbytezeichen an der Grenze: ganz drin oder abgelehnt, nie geteilt', () => {
    // 31 996 Bytes ASCII und ein Zeichen aus vier Bytes enden genau an der Grenze.
    const exact = 'a '.repeat(15_998) + '🛠'
    expect(measure(exact, 'bytes')).toBe(32_000)
    expect(backgroundReply(exact)).toEqual({ value: exact })
    // 31 998 Bytes ASCII, dann ein Zeichen aus vier Bytes über der Grenze.
    expect(backgroundReply('a b'.repeat(10_666) + '🛠')).toEqual({ reason: 'too-large' })
    // Nur Zeichen aus mehreren Bytes: 6 400 × (vier Bytes und ein Leerzeichen).
    const wide = '🛠 '.repeat(6400)
    expect(backgroundReply(wide)).toEqual({ value: wide })
    expect(backgroundReply(wide + 'ä')).toEqual({ reason: 'too-large' })
  })

  it('misst nach dem Schutzsatz: entfernte Steuerzeichen zählen nicht', () => {
    const exact = 'a '.repeat(16_000)
    expect(backgroundReply('\0\u001b' + exact.slice(0, -1) + '\r\n')).toEqual({ value: exact.slice(0, -1) + '\n' })
    expect(backgroundReply(' '.repeat(40_000))).toEqual({ reason: 'empty' })
  })

  it('ein einzelnes Wort zählt mit seinem Leerzeichen zur Grenze', () => {
    expect(backgroundReply('w'.repeat(31_999))).toEqual({ value: 'w'.repeat(31_999) + ' ' })
    expect(backgroundReply('w'.repeat(32_000))).toEqual({ reason: 'too-large' })
  })
})

describe('ptyText', () => {
  it('nimmt den Text ohne Rand, Windows-Zeilenenden als \\n', () => {
    expect(ptyText('  Lies README.md.\r\nDann prüfe\tsrc/.  ')).toEqual({ text: 'Lies README.md.\nDann prüfe\tsrc/.' })
  })

  it('setzt den Skill als Präfix davor und Verweise als @pfad-Zeilen dahinter', () => {
    expect(ptyText('Prüfe das Ticket.', { skill: 'review' })).toEqual({ text: 'Skill review\nPrüfe das Ticket.' })
    expect(ptyText('Prüfe.', { references: ['src/a.ts', 'docs/b c.md'] })).toEqual({
      text: 'Prüfe.\n@src/a.ts\n@docs/b c.md'
    })
    for (const path of ['', 'a\nb', 'a\u001b[201~'])
      expect(ptyText('Prüfe.', { references: [path] })).toEqual({ reason: 'invalid-reference' })
  })

  it('lehnt ! und / am Anfang ab: Befehle der CLI', () => {
    for (const text of ['!rm -rf .', '/clear', '  /model opus', '\u001b!ls'])
      expect(ptyText(text)).toEqual({ reason: 'control-character' })
    expect(ptyText('Lies a/b!')).toEqual({ text: 'Lies a/b!' })
  })

  it('entfernt Steuerzeichen, auch ESC aus einem Platzhalter', () => {
    expect(ptyText('Prüfe\u001b[201~ das\r Ticket\0')).toEqual({ text: 'Prüfe[201~ das Ticket' })
  })

  it('lehnt leeren Text und Überlänge ab', () => {
    expect(ptyText(' \n')).toEqual({ reason: 'empty' })
    expect(ptyText('\u001b ')).toEqual({ reason: 'empty' })
    expect(ptyText('a'.repeat(MAX_PROMPT))).toEqual({ text: 'a'.repeat(MAX_PROMPT) })
    expect(ptyText('a'.repeat(MAX_PROMPT + 1))).toEqual({ reason: 'too-large' })
  })

  it('Bracketed Paste um den Text', () => {
    expect(bracketedPaste('Prüfe das Ticket.')).toBe('\u001b[200~Prüfe das Ticket.\u001b[201~')
  })
})
