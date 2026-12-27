import { mkdtempSync, readFileSync, rmSync, writeFileSync, mkdirSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { compareGolden, expectGolden } from './golden'

let root: string

beforeEach(() => {
  root = mkdtempSync(join(tmpdir(), 'minimap-golden-'))
})
afterEach(() => {
  rmSync(root, { recursive: true, force: true })
})

function record(name: string, bytes: string | Buffer) {
  mkdirSync(join(root, name.split('/')[0]!), { recursive: true })
  writeFileSync(join(root, name), bytes)
}

describe('Hilfe der wörtlichen Tests', () => {
  it('gleiche Datei ist grün', () => {
    record('weg/fall.en.txt', 'Hallo\nWelt')
    expect(compareGolden('weg/fall.en.txt', 'Hallo\nWelt', { root })).toBe('same')
    expect(() => expectGolden('weg/fall.en.txt', 'Hallo\nWelt', { root, update: false })).not.toThrow()
  })

  it('ein Unterschied ist rot, auch nur ein Zeilenende oder ein Wagenrücklauf', () => {
    record('weg/fall.en.txt', 'Hallo\nWelt')
    expect(compareGolden('weg/fall.en.txt', 'Hallo\nWelt\n', { root })).toBe('differs')
    expect(compareGolden('weg/fall.en.txt', 'Hallo\r\nWelt', { root })).toBe('differs')
    expect(() => expectGolden('weg/fall.en.txt', 'Hallo Welt', { root, update: false })).toThrow()
  })

  it('vergleicht Bytes: gleiche Zeichen in anderer Normalform sind ein Unterschied', () => {
    record('weg/fall.de.txt', 'Grüße')
    expect(compareGolden('weg/fall.de.txt', 'Gru\u0308ße', { root })).toBe('differs')
  })

  it('eine fehlende Aufzeichnung ist rot und wird ohne Freigabe nicht angelegt', () => {
    expect(compareGolden('weg/neu.en.txt', 'x', { root })).toBe('missing')
    expect(() => expectGolden('weg/neu.en.txt', 'x', { root, update: false })).toThrow(/fehlt/)
    expect(() => readFileSync(join(root, 'weg/neu.en.txt'))).toThrow()
  })

  it('schreibt nur mit Freigabe neu, danach ist der Vergleich grün', () => {
    record('weg/fall.en.txt', 'alt')
    expect(compareGolden('weg/fall.en.txt', 'neu', { root, update: true })).toBe('written')
    expect(readFileSync(join(root, 'weg/fall.en.txt'), 'utf8')).toBe('neu')
    expect(compareGolden('weg/fall.en.txt', 'neu', { root })).toBe('same')
  })

  it('JSON mit zwei Leerzeichen Einzug und einem Zeilenende', () => {
    expect(compareGolden('weg/fall.en.json', [{ type: 'text', text: 'a' }], { root, update: true })).toBe('written')
    expect(readFileSync(join(root, 'weg/fall.en.json'), 'utf8')).toBe(
      '[\n  {\n    "type": "text",\n    "text": "a"\n  }\n]\n'
    )
  })

  it('nimmt nur Namen der Form <weg>/<fall>.<de|en>.txt|json', () => {
    for (const name of ['fall.en.txt', 'weg/fall.fr.txt', 'weg/fall.en.md', '../weg/fall.en.txt', 'Weg/Fall.en.txt'])
      expect(compareGolden(name, 'x', { root, update: true })).toBe('invalid-name')
  })
})
