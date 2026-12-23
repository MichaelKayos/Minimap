/**
 * Kodierer `ollama` (cli-aufrufe/21): Systemprompt aus dem Katalog mit `AGENTS.md` über einen Platzhalter, gekürzt
 * über den Schutzsatz; die Nachricht des Nutzers mit Verweisen als JSON-Zeilen, Bilder und Skills `unsupported-part`.
 * Den ganzen Wortlaut prüft die Aufzeichnung `tests/unit/main/prompts/recordings/ollama.test.ts`.
 */
import { describe, expect, it } from 'vitest'
import { CLIP_MARK } from '@src/shared/prompts/clip'
import { ollamaSystem, ollamaUserText, type OllamaSystem } from '@src/shared/prompts/encode/ollama'
import type { PromptInput } from '@src/shared/prompts/input'
import { catalogueTexts } from '@src/shared/prompts/text-of'
import type { PromptTextId } from '@src/shared/prompts/texts/ids'

const en = catalogueTexts('en')
const de = catalogueTexts('de')
const parts: OllamaSystem = { cwd: '/projekt', tools: ['read_file'], writes: false }
const agentsOf = (prompt: string) => prompt.split('(AGENTS.md):\n')[1]

describe('ollamaSystem', () => {
  it('nimmt Rahmen und Zeilen der Werkzeuge aus dem Katalog in der gegebenen Sprache', () => {
    expect(ollamaSystem(parts, de)).toContain('Arbeitsordner: /projekt\nWerkzeuge: read_file.')
    expect(ollamaSystem(parts, en)).toContain('Working folder: /projekt\nTools: read_file.')
    expect(ollamaSystem({ ...parts, tools: [] }, en)).toContain(en('ollama.tools.none'))
    expect(ollamaSystem({ ...parts, writes: true }, de)).toContain(de('ollama.tools.approval'))
  })

  it('nimmt eine Abweichung des Katalogs', () => {
    const own = (id: PromptTextId) => (id === 'ollama.system' ? 'Ordner {{cwd}}. {{tools}}' : en(id))
    expect(ollamaSystem({ ...parts, tools: [] }, own)).toBe('Ordner /projekt. ' + en('ollama.tools.none'))
  })

  it('liest Arbeitsordner, Werkzeugnamen und AGENTS.md nie nach Platzhaltern', () => {
    const prompt = ollamaSystem(
      { cwd: '/p/{{tools}}', tools: ['{{cwd}}'], writes: false, agents: '{{block.untrusted}} $& {{agents}}' },
      en
    )
    expect(prompt).toContain('Working folder: /p/{{tools}}\nTools: {{cwd}}.')
    expect(agentsOf(prompt)).toBe('{{block.untrusted}} $& {{agents}}')
  })

  it('lässt eine leere AGENTS.md weg und schneidet Leerraum an den Rändern ab', () => {
    expect(ollamaSystem({ ...parts, agents: ' \n\t' }, en)).toBe(ollamaSystem(parts, en))
    expect(agentsOf(ollamaSystem({ ...parts, agents: '\n  Regel\n\n' }, en))).toBe('Regel')
  })

  it('formt AGENTS.md über den Schutzsatz: Windows-Zeilenenden und Steuerzeichen', () => {
    expect(agentsOf(ollamaSystem({ ...parts, agents: 'eins\r\nzwei\u0000\u0007drei\tvier' }, en))).toBe(
      'eins\nzweidrei\tvier'
    )
  })

  it('kürzt eine lange AGENTS.md mit Kopf, Marke und Ende auf 16 000 Zeichen, nie mitten in einem Zeichen', () => {
    const agents = 'Anfang ' + '😀'.repeat(9000) + ' Ende'
    const kept = agentsOf(ollamaSystem({ ...parts, agents }, en))!
    expect(kept.length).toBeLessThanOrEqual(16_000)
    expect(kept.startsWith('Anfang ')).toBe(true)
    expect(kept.endsWith(' Ende')).toBe(true)
    expect(kept).toContain(CLIP_MARK)
    expect(kept).not.toMatch(/[\uD800-\uDBFF](?![\uDC00-\uDFFF])|(?<![\uD800-\uDBFF])[\uDC00-\uDFFF]/u)
  })
})

describe('ollamaUserText', () => {
  const input = (more: Partial<PromptInput> = {}): PromptInput => ({
    text: 'Was steht da?',
    references: [],
    images: [],
    skills: [],
    ...more
  })
  const png = Uint8Array.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])

  it('setzt je Verweis eine JSON-Zeile vor den Text, in der Folge der Verweise', () => {
    const references = [
      { kind: 'file', entry: 'README.md', text: '# Projekt\n' },
      { kind: 'quote', text: 'Zitat' },
      { kind: 'attachment', name: 'notiz.txt', text: 'Notiz' }
    ]
    expect(ollamaUserText(input(), references)).toEqual({
      text: references.map((item) => JSON.stringify(item)).join('\n') + '\nWas steht da?'
    })
    expect(ollamaUserText(input(), [])).toEqual({ text: 'Was steht da?' })
  })

  it.each([
    ['ein Bild der Eingabe', input({ images: [{ kind: 'png', bytes: png }] }), []],
    ['ein Skill der Eingabe', input({ skills: [{ id: 'pruefen', instructions: 'Prüfe.' }] }), []],
    ['ein Skill als Verweis', input(), [{ kind: 'skill', id: 'pruefen' }]],
    ['ein angehängtes Bild', input(), [{ kind: 'attachment', name: 'foto.jpeg', text: 'AAAA' }]],
    ['der Blick des Fensters', input(), [{ kind: 'glance' }]]
  ])('lehnt %s mit unsupported-part ab', (_, value, references) => {
    expect(ollamaUserText(value, references)).toEqual({ reason: 'unsupported-part' })
  })

  it('prüft den Text mit dem Schutzsatz', () => {
    expect(ollamaUserText(input({ text: ' \n' }), [])).toEqual({ text: ' \n' })
    expect(ollamaUserText(input({ text: 'x'.repeat(100_001) }), [])).toEqual({ reason: 'too-large' })
    expect(ollamaUserText(input({ text: 'a\r\nb\u0000' }), [])).toEqual({ text: 'a\nb' })
  })
})
