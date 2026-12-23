import { describe, expect, it } from 'vitest'
import { imageKindOf, readPromptInput } from '@src/shared/prompts/input'
import { PROMPT_REASONS } from '@src/shared/prompts/reasons'

const png = Uint8Array.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0])
const jpeg = Uint8Array.from([0xff, 0xd8, 0xff, 0xe0])
const webp = new TextEncoder().encode('RIFF\0\0\0\0WEBPVP8 ')
const gif = new TextEncoder().encode('GIF89a')

const empty = { text: 'Hallo', references: [], images: [], skills: [] }

describe('Eingabemodell der Prompts', () => {
  it('nimmt Text, Verweise mit Pfad, Ausschnitt und Inhalt, Bilder und Skills', () => {
    const input = {
      text: 'Prüfe das.',
      references: [
        { path: 'README.md', content: '# Projekt\n' },
        { path: 'src/a.ts', excerpt: { from: 2, to: 3 }, content: 'const a = 1\n' }
      ],
      images: [
        { kind: 'png', bytes: png },
        { kind: 'jpeg', bytes: jpeg },
        { kind: 'webp', bytes: webp }
      ],
      skills: [{ id: 'review', instructions: '# Review' }]
    }
    expect(readPromptInput(input)).toEqual(input)
  })

  it('erkennt Bilder an den Magic-Bytes wie heute: PNG, JPEG, WebP, kein GIF', () => {
    expect(imageKindOf(png)).toBe('png')
    expect(imageKindOf(jpeg)).toBe('jpeg')
    expect(imageKindOf(webp)).toBe('webp')
    expect(imageKindOf(gif)).toBeUndefined()
    expect(imageKindOf(new Uint8Array())).toBeUndefined()
  })

  it.each([
    ['Art passt nicht zu den Bytes', { kind: 'png', bytes: jpeg }],
    ['GIF', { kind: 'gif', bytes: gif }],
    ['leere Bytes', { kind: 'png', bytes: new Uint8Array() }],
    ['Bytes als Text', { kind: 'png', bytes: 'iVBORw0KGgo=' }],
    ['fremdes Feld', { kind: 'png', bytes: png, url: 'https://example.org/a.png' }]
  ])('lehnt ein Bild ab: %s', (_, image) => {
    expect(readPromptInput({ ...empty, images: [image] })).toEqual({ reason: 'invalid-image' })
  })

  it.each([
    ['leerer Pfad', { path: '', content: 'x' }],
    ['Steuerzeichen im Pfad', { path: 'a\u0007.md', content: 'x' }],
    ['NUL im Inhalt', { path: 'a.md', content: 'a\0b' }],
    ['Ausschnitt verkehrt', { path: 'a.md', excerpt: { from: 3, to: 2 }, content: 'x' }],
    ['Ausschnitt ab Zeile 0', { path: 'a.md', excerpt: { from: 0, to: 2 }, content: 'x' }],
    ['ohne Inhalt', { path: 'a.md' }],
    ['fremdes Feld', { path: 'a.md', content: 'x', url: 'file:///a.md' }]
  ])('lehnt einen Verweis ab: %s', (_, reference) => {
    expect(readPromptInput({ ...empty, references: [reference] })).toEqual({ reason: 'invalid-reference' })
  })

  it.each([
    ['ungültige ID', { id: '../x', instructions: 'a' }],
    ['ohne Anweisung', { id: 'review', instructions: '' }]
  ])('lehnt einen Skill als Verweis ab: %s', (_, skill) => {
    expect(readPromptInput({ ...empty, skills: [skill] })).toEqual({ reason: 'invalid-reference' })
  })

  it.each([
    ['kein Objekt', 'Hallo'],
    ['Text keine Zeichenkette', { ...empty, text: 3 }],
    ['fehlender Teil', { text: 'Hallo', references: [], images: [] }],
    ['unbekannter Teil', { ...empty, audio: [] }]
  ])('lehnt eine Eingabe in anderer Form ab: %s', (_, value) => {
    expect(readPromptInput(value)).toEqual({ reason: 'unsupported-part' })
  })

  it('wirft nie und gibt nur Gründe aus der geschlossenen Menge', () => {
    for (const value of [null, undefined, [], { ...empty, references: null }, { ...empty, images: [null] }]) {
      const read = readPromptInput(value)
      expect('reason' in read && PROMPT_REASONS.includes(read.reason)).toBe(true)
    }
  })
})
