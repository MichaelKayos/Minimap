/**
 * Kodierer `antigravity` für `agy -i` (cli-aufrufe/20, ADR 0046): bisher ohne Schutz. Jetzt derselbe Schutzsatz wie
 * jedes Argument (`USER_TEXT`, P5) und Einzelwortschutz. Ein `--` passt nicht zwischen `-i` und seinen Wert; ein Text
 * mit `-` am Anfang bekommt darum ein Leerzeichen davor und ist so kein Schalter.
 */
import { describe, expect, it } from 'vitest'
import { MAX_PROMPT } from '@src/shared/contract/values'
import { antigravityInteractive } from '@src/shared/prompts/encode/antigravity'

describe('antigravityInteractive', () => {
  it('lässt Text mit Leerraum ohne Strich am Anfang, wie er ist', () => {
    expect(antigravityInteractive('Prüfe das Ticket.\n--model other')).toEqual({
      value: 'Prüfe das Ticket.\n--model other'
    })
  })

  it('ein Strich am Anfang bekommt ein Leerzeichen davor: kein Schalter', () => {
    expect(antigravityInteractive('--help')).toEqual({ value: ' --help' })
    expect(antigravityInteractive('-m x')).toEqual({ value: ' -m x' })
  })

  it('hängt an ein einzelnes Wort ein Leerzeichen', () => {
    expect(antigravityInteractive('update')).toEqual({ value: 'update ' })
  })

  it('entfernt Steuerzeichen und NUL, macht Windows-Zeilenenden zu \\n', () => {
    expect(antigravityInteractive('\u001b[32mgrün\u001b[0m\r\nweiter\0')).toEqual({ value: '[32mgrün[0m\nweiter' })
  })

  it('ohne Text oder nur aus Leerraum: kein -i', () => {
    expect(antigravityInteractive('')).toEqual({ value: '' })
    expect(antigravityInteractive('  ')).toEqual({ value: '' })
  })

  it('lehnt Überlänge ab', () => {
    expect(antigravityInteractive('a '.repeat(MAX_PROMPT / 2) + 'b')).toEqual({ reason: 'too-large' })
    expect(antigravityInteractive('-' + 'a '.repeat(MAX_PROMPT / 2 - 1) + 'b')).toEqual({ reason: 'too-large' })
  })
})
