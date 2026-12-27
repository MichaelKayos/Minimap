/**
 * Kodierer `codex` (cli-aufrufe/19): Elemente von `turn/start` gegen die Aufzeichnungen aus 14 (`codex-turn/*.json`,
 * dieselben Dateien wie `tests/unit/main/prompts/recordings/codex-turn.test.ts`), die Umschreibung `/name` → `$name`
 * wörtlich und der Schutzsatz, der wie bei allen Anbietern Steuerzeichen entfernt und nur Überlänge ablehnt.
 */
import { describe, expect, it } from 'vitest'
import { codexTurnItems } from '@src/shared/prompts/encode/codex'
import { wireReferences } from '@src/shared/prompts/encode/references'
import type { PromptInput } from '@src/shared/prompts/input'
import { expectGolden } from '@tests/unit/shared/prompts/golden'

const skillPath = 'C:/code/.agents/skills/review/SKILL.md'
const paths = new Map([['review', skillPath]])
const input = (text: string, more: Partial<PromptInput> = {}): PromptInput => ({
  text,
  references: [],
  images: [],
  skills: [],
  ...more
})
const textOf = (result: ReturnType<typeof codexTurnItems>) =>
  'items' in result ? result.items.find((item) => item.type === 'text')?.text : result.reason

describe('codexTurnItems gegen die Aufzeichnungen', () => {
  it('nur Nutzertext', () => {
    const result = codexTurnItems(input('Fasse die Änderungen zusammen.\n--model other'), [], paths)
    expectGolden('codex-turn/text.en.json', 'items' in result ? result.items : result)
  })

  it('Verweis, Zeilen, Bild als Data-URL und Skill', () => {
    const references = wireReferences(
      [
        { kind: 'file', entry: 'README.md' },
        { kind: 'lines', entry: 'src/a.ts', from: 2, to: 3 },
        { kind: 'attachment', name: 'bild.png' },
        { kind: 'skill', id: 'review' }
      ],
      [
        { index: 0, text: '# Projekt\n' },
        { index: 1, text: 'const a = 1\nconst b = 2\n' },
        { index: 2, text: 'data:image/png;base64,iVBORw0KGgo=' }
      ]
    )
    const result = codexTurnItems(input('/review Prüfe den Anhang.'), references, paths)
    expectGolden('codex-turn/verweis-bild-skill.en.json', 'items' in result ? result.items : result)
  })

  it('Skill ohne Nennung steht vorn', () => {
    const result = codexTurnItems(input('Prüfe den Anhang.'), [{ kind: 'skill', id: 'review' }], paths)
    expectGolden('codex-turn/skill-vorn.en.json', 'items' in result ? result.items : result)
  })
})

describe('Umschreibung /name → $name', () => {
  const references = [
    { kind: 'skill', id: 'review' },
    { kind: 'skill', id: 'plan' }
  ]
  const both = new Map([...paths, ['plan', 'C:/code/.agents/skills/plan/SKILL.md']])

  it('schreibt nur gewählte Skills als eigenes Wort um, nicht genannte stehen vorn', () => {
    const result = codexTurnItems(input('/review a/plan /plan, /other\t/review'), references, both)
    expect(textOf(result)).toBe('$plan $review a/plan /plan, /other\t$review')
  })

  it('setzt die Skills nach dem Text als eigene Elemente mit Pfad', () => {
    const result = codexTurnItems(input('x /plan'), references, both)
    expect('items' in result && result.items.slice(1)).toEqual([
      { type: 'skill', name: 'review', path: skillPath },
      { type: 'skill', name: 'plan', path: 'C:/code/.agents/skills/plan/SKILL.md' }
    ])
  })

  it('ein Skill ohne Pfad ergibt invalid-reference', () => {
    expect(codexTurnItems(input('x'), references, paths)).toEqual({ reason: 'invalid-reference' })
  })
})

describe('Schutzsatz', () => {
  it.each([
    ['NUL', 'a\u0000b'],
    ['BEL', 'a\u0007b'],
    ['einzelnes CR', 'a\rb'],
    ['DEL', 'a\u007fb'],
    ['C1', 'a\u0085b'],
    ['ESC', 'a\u001bb']
  ])('entfernt %s wie Ollama, auch mit Skill', (_, text) => {
    expect(textOf(codexTurnItems(input(text), [], paths))).toBe('ab')
    expect(textOf(codexTurnItems(input(text), [{ kind: 'skill', id: 'review' }], paths))).toBe('$review ab')
  })

  it('entfernt ESC und einzelnes CR aus eingefügter Terminalausgabe, behält Zeilen und Tabs', () => {
    const pasted = '\u001b[31mFAIL\u001b[0m\ttests/a.test.ts\r\n  erwartet 1\rerhalten 2\r\n'
    expect(textOf(codexTurnItems(input(pasted), [], paths))).toBe(
      '[31mFAIL[0m\ttests/a.test.ts\n  erwartet 1erhalten 2\n'
    )
  })

  it('lehnt nur Überlänge ab', () => {
    expect(codexTurnItems(input('x'.repeat(100_001)), [], paths)).toEqual({ reason: 'too-large' })
  })

  it('lässt Tab, Zeilenende und Leerraum durch und macht aus Windows-Zeilenenden \\n', () => {
    expect(textOf(codexTurnItems(input('a\tb\nc'), [], paths))).toBe('a\tb\nc')
    expect(textOf(codexTurnItems(input('a\r\nb'), [], paths))).toBe('a\nb')
    expect(textOf(codexTurnItems(input('  '), [], paths))).toBe('  ')
  })

  it('prüft keine Inhalte der Verweise: JSON trägt sie maskiert', () => {
    const result = codexTurnItems(input('x'), [{ kind: 'file', entry: 'a', text: 'a\u0000b' }], paths)
    expect('items' in result && result.items[0]).toEqual({
      type: 'text',
      text: '{"kind":"file","entry":"a","text":"a\\u0000b"}\n'
    })
  })

  it('nimmt Teile neben dem Text nur als Verweise', () => {
    const png = Uint8Array.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])
    expect(codexTurnItems(input('x', { images: [{ kind: 'png', bytes: png }] }), [], paths)).toEqual({
      reason: 'unsupported-part'
    })
  })
})
