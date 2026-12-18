import { describe, expect, it } from 'vitest'
import table from '../../../fixtures/text-shape/text-shape.json'
import { editorShape, markdownShape, setupHash, setupShape, stripBom, toLf } from '../../../src/shared/text-shape'

/** Die erwarteten Werte stammen aus den Regeln vor architecture/43 (`explorer/save`, `workflow/markdown`, `setup/plan`). */
const rules = { editor: editorShape, markdown: markdownShape, setup: setupShape }

describe.each(Object.entries(rules))('%s', (name, rule) => {
  it.each(table.cases)('$note', ({ file, edit, expected }) => {
    const { shape, written } = expected[name as keyof typeof rules]
    expect(rule.shapeOf(file)).toEqual(shape)
    expect(rule.reshape(edit, rule.shapeOf(file))).toBe(written)
  })
})

describe('Hilfen', () => {
  it('toLf macht CRLF und einzelnes CR zu LF, stripBom nimmt nur ein BOM am Anfang', () => {
    expect(toLf('a\r\nb\rc\n')).toBe('a\nb\nc\n')
    expect(stripBom('\uFEFFa\uFEFF')).toBe('a\uFEFF')
    expect(stripBom('a')).toBe('a')
  })

  it.each(table.cases.filter((c) => 'json' in c))('JSON-Text ohne Marke: $note', ({ file, json }) => {
    expect(JSON.parse(stripBom(file))).toEqual(JSON.parse(json as string))
  })

  it('setupHash setzt sha256: vor den Wert, den der Aufrufer rechnet', () => {
    expect(setupHash((text) => `<${text}>`)('x')).toBe('sha256:<x>')
  })
})
