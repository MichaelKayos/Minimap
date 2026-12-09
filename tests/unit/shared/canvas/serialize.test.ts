import { describe, expect, it } from 'vitest'
import { fixture } from './fixture.testutil'
import { DEFAULT_LAYOUT } from '../../../../src/shared/canvas/model'
import { parseCanvas } from '../../../../src/shared/canvas/parse'
import { serializeCanvas } from '../../../../src/shared/canvas/serialize'

/** Zeilen, die sich zwischen alt und neu unterscheiden (gleiche Zeilenzahl vorausgesetzt). */
function diffLines(a: string, b: string): string[] {
  const x = a.split(/\r?\n/)
  const y = b.split(/\r?\n/)
  expect(y).toHaveLength(x.length)
  return y.filter((line, i) => line !== x[i])
}

describe('serializeCanvas', () => {
  it.each(['obsidian-plain.canvas', 'advanced.canvas', 'two-spaces.canvas', 'one-line.canvas'])(
    'ergibt ohne Änderung dieselben Bytes: %s',
    (name) => {
      const text = fixture(name)
      const r = parseCanvas(text)
      expect(r.ok && serializeCanvas(r.file)).toBe(text)
    }
  )
  it('schreibt im Stil der Datei zurück', () => {
    const text = fixture('two-spaces.canvas')
    const r = parseCanvas(text)
    if (!r.ok) throw new Error('nicht gelesen')
    const node = r.file.doc.nodes[0]
    if (!node) throw new Error('kein Knoten')
    node.x = 40
    const changed = diffLines(text, serializeCanvas(r.file))
    expect(changed).toHaveLength(1)
    expect(changed[0]).toContain('"x": 40')
  })
  it('hängt neue Felder in Obsidians Reihenfolge an', () => {
    const r = parseCanvas('{"nodes":[{"id":"a","type":"text","text":"t","x":0,"y":0,"width":1,"height":1}],"edges":[]}')
    if (!r.ok) throw new Error('nicht gelesen')
    const node = r.file.doc.nodes[0]
    if (!node) throw new Error('kein Knoten')
    node.color = '1'
    expect(serializeCanvas(r.file)).toBe(
      '{"nodes":[{"id":"a","type":"text","text":"t","x":0,"y":0,"width":1,"height":1,"color":"1"}],"edges":[]}'
    )
  })
  it('schreibt neue Datei wie Obsidian', () => {
    expect(serializeCanvas({ doc: { nodes: [], edges: [] }, layout: DEFAULT_LAYOUT })).toBe(
      '{\n\t"nodes":[],\n\t"edges":[]\n}'
    )
  })
  it('schreibt im Obsidian-Stil jeden Knoten kompakt auf eine Zeile', () => {
    const node = { id: 'a', type: 'text' as const, text: 't', x: 0, y: 0, width: 1, height: 1 }
    expect(serializeCanvas({ doc: { nodes: [node], edges: [] }, layout: DEFAULT_LAYOUT })).toBe(
      '{\n\t"nodes":[\n\t\t' + JSON.stringify(node) + '\n\t],\n\t"edges":[]\n}'
    )
  })
  it('lässt fehlende Listen weg, solange sie leer sind', () => {
    for (const text of ['{}', '{"zz":1}']) {
      const r = parseCanvas(text)
      expect(r.ok && serializeCanvas(r.file)).toBe(text)
    }
    const r = parseCanvas('{"nodes":[]}')
    expect(r.ok && serializeCanvas(r.file)).toBe('{"nodes":[]}')
  })
  it('schreibt eine neu hinzugekommene Liste auch, wenn sie in der Datei fehlte', () => {
    const r = parseCanvas('{"zz":1}')
    if (!r.ok) throw new Error('nicht gelesen')
    r.file.doc.edges.push({ id: 'e', fromNode: 'a', toNode: 'b' })
    expect(serializeCanvas(r.file)).toBe('{"zz":1,"edges":[{"id":"e","fromNode":"a","toNode":"b"}]}')
  })
})
