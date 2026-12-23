import { describe, expect, it } from 'vitest'
import { endOfOptions, guardInput, guardText, type GuardRules } from '@src/shared/prompts/guards'
import { CLIP_MARK } from '@src/shared/prompts/clip'
import { PROMPT_REASONS } from '@src/shared/prompts/reasons'
import type { PromptInput } from '@src/shared/prompts/input'

const rules: GuardRules = { limit: 100, unit: 'chars', overflow: 'refuse', controls: 'refuse' }
const png = Uint8Array.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])
const input = (patch: Partial<PromptInput> = {}): PromptInput => ({
  text: 'Prüfe das.',
  references: [],
  images: [],
  skills: [],
  ...patch
})

describe('Schutzsatz der Prompts', () => {
  it('die geschlossene Menge der Gründe ist die der Spec', () => {
    expect([...PROMPT_REASONS].sort()).toEqual(
      [
        'empty',
        'too-large',
        'control-character',
        'unsupported-part',
        'invalid-reference',
        'invalid-image',
        'placeholder-missing',
        'placeholder-unknown',
        'locked-part'
      ].sort()
    )
  })

  it('lässt Text mit Zeilenumbruch und Tabulator durch', () => {
    expect(guardText('a\tb\nc', rules)).toEqual({ text: 'a\tb\nc' })
  })

  it('macht aus Windows-Zeilenenden einfache, ein einzelner Wagenrücklauf bleibt ein Steuerzeichen', () => {
    expect(guardText('a\r\nb', rules)).toEqual({ text: 'a\nb' })
    expect(guardText('a\rb', rules)).toEqual({ reason: 'control-character' })
  })

  it.each([
    ['NUL', 'a\0b'],
    ['Escape', 'a\u001b[2Jb'],
    ['Backspace', 'a\bb'],
    ['DEL', 'a\u007fb'],
    ['C1', 'a\u009bb']
  ])('lehnt Steuerzeichen ab: %s', (_, text) => {
    expect(guardText(text, rules)).toEqual({ reason: 'control-character' })
  })

  it('entfernt Steuerzeichen, wo der Weg es so hält', () => {
    expect(guardText('a\0b\u001bc\nd', { ...rules, controls: 'strip' })).toEqual({ text: 'abc\nd' })
  })

  it('lehnt einen leeren Text ab, auch nur aus Leerraum oder entfernten Zeichen', () => {
    expect(guardText('', rules)).toEqual({ reason: 'empty' })
    expect(guardText(' \n\t', rules)).toEqual({ reason: 'empty' })
    expect(guardText('\0', { ...rules, controls: 'strip' })).toEqual({ reason: 'empty' })
    expect(guardText('', { ...rules, allowEmpty: true })).toEqual({ text: '' })
  })

  it('lehnt für die PTY `!` und `/` am Anfang ab, wie heute', () => {
    const pty = { ...rules, pty: true }
    expect(guardText('!rm -rf', pty)).toEqual({ reason: 'control-character' })
    expect(guardText('/clear', pty)).toEqual({ reason: 'control-character' })
    expect(guardText('  /clear', pty)).toEqual({ reason: 'control-character' })
    expect(guardText('Lies a/b', pty)).toEqual({ text: 'Lies a/b' })
    expect(guardText('/clear', rules)).toEqual({ text: '/clear' })
  })

  it('Überlauf: `refuse` lehnt ab, `clip` kürzt mit Kopf, Ende und Marke', () => {
    const long = 'a'.repeat(60) + 'b'.repeat(60)
    expect(guardText(long, rules)).toEqual({ reason: 'too-large' })
    const clipped = guardText(long, { ...rules, overflow: 'clip' })
    expect('text' in clipped && clipped.text.length <= 100 && clipped.text.includes(CLIP_MARK)).toBe(true)
  })

  it('misst Grenzen je Weg in Bytes, wo der Weg es heute so hält', () => {
    expect(guardText('ää', { ...rules, limit: 3, unit: 'bytes' })).toEqual({ reason: 'too-large' })
    expect(guardText('ää', { ...rules, limit: 3, unit: 'chars' })).toEqual({ text: 'ää' })
  })

  it('setzt einen Prompt als Argument hinter `--`, ein einzelnes Wort mit Leerzeichen', () => {
    expect(endOfOptions('--model other')).toEqual(['--', '--model other'])
    expect(endOfOptions('update')).toEqual(['--', 'update '])
    expect(endOfOptions('-p')).toEqual(['--', '-p '])
  })
})

describe('Schutzsatz für die ganze Eingabe', () => {
  const all: GuardRules = { ...rules, parts: { references: true, images: true, skills: true } }

  it('prüft den Text und behält die Teile', () => {
    const value = input({
      text: 'a\r\nb',
      references: [{ path: 'a.md', content: 'x' }],
      images: [{ kind: 'png', bytes: png }],
      skills: [{ id: 'review', instructions: '# Review' }]
    })
    expect(guardInput(value, all)).toEqual({ ...value, text: 'a\nb' })
    expect(guardInput(input({ text: '\0' }), all)).toEqual({ reason: 'control-character' })
  })

  it.each([
    ['Verweise', { references: [{ path: 'a.md', content: 'x' }] }],
    ['Bilder', { images: [{ kind: 'png' as const, bytes: png }] }],
    ['Skills', { skills: [{ id: 'review', instructions: 'x' }] }]
  ])('lehnt %s ab, die der Weg nicht nimmt', (_, patch) => {
    expect(guardInput(input(patch), rules)).toEqual({ reason: 'unsupported-part' })
  })

  it('begrenzt den ganzen Auftrag in Bytes, mit Inhalt der Verweise, Bildern und Anweisungen', () => {
    const value = input({
      text: 'abc',
      references: [{ path: 'a.md', content: 'ä'.repeat(10) }],
      images: [{ kind: 'png', bytes: png }],
      skills: [{ id: 'review', instructions: 'xyz' }]
    })
    expect(guardInput(value, { ...all, contextBytes: 3 + 20 + 8 + 3 })).toEqual(value)
    expect(guardInput(value, { ...all, contextBytes: 3 + 20 + 8 + 2 })).toEqual({ reason: 'too-large' })
  })
})
