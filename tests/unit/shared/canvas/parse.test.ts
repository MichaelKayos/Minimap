import { describe, expect, it } from 'vitest'
import { fixture } from './fixture.testutil'
import { parseCanvas } from '../../../../src/shared/canvas/parse'

describe('parseCanvas', () => {
  it('liest JSON Canvas ohne Advanced', () => {
    const r = parseCanvas(fixture('obsidian-plain.canvas'))
    expect(r.ok && r.file.doc.nodes.map((n) => n.type)).toEqual(['text', 'file', 'link', 'group'])
    expect(r.ok && r.file.layout).toMatchObject({ style: 'obsidian', indent: '\t', newline: '\n', finalNewline: false })
  })
  it('behält unbekannte Felder', () => {
    const r = parseCanvas(fixture('advanced.canvas'))
    expect(r.ok && r.file.doc['x-extra']).toBe(true)
    expect(r.ok && r.file.doc.nodes[0]?.styleAttributes?.['foo']).toBe(1)
    expect(r.ok && r.file.doc.nodes[2]?.['portal']).toEqual({ file: 'andere.canvas' })
    expect(r.ok && r.file.doc.metadata?.['startNode']).toBe('a1')
  })
  it('erkennt Stil mit 2 Leerzeichen und CRLF', () => {
    const r = parseCanvas(fixture('two-spaces.canvas'))
    expect(r.ok && r.file.layout).toMatchObject({ style: 'pretty', indent: '  ', newline: '\r\n', finalNewline: true })
    expect(r.ok && r.file.doc.nodes[0]?.x).toBe(12.5)
  })
  it('erkennt einzeilige Dateien', () => {
    expect(parseCanvas(fixture('one-line.canvas'))).toMatchObject({ ok: true, file: { layout: { style: 'compact' } } })
  })
  it('merkt, ob nodes und edges in der Datei standen', () => {
    expect(parseCanvas('{"nodes":[]}')).toMatchObject({
      ok: true,
      file: { layout: { hadNodes: true, hadEdges: false } }
    })
    expect(parseCanvas('{}')).toMatchObject({ ok: true, file: { layout: { hadNodes: false, hadEdges: false } } })
  })
  it('liest eine Datei mit BOM wie eine ohne', () => {
    expect(parseCanvas('﻿{"nodes":[]}')).toEqual(parseCanvas('{"nodes":[]}'))
  })
  it('lehnt ungültiges JSON ab', () => expect(parseCanvas('{"nodes": [')).toEqual({ ok: false, reason: 'json' }))
  it('lehnt Knoten ohne id ab', () =>
    expect(parseCanvas('{"nodes":[{"type":"text","x":0,"y":0,"width":1,"height":1}]}')).toEqual({
      ok: false,
      reason: 'shape'
    }))
  it('lehnt eine Wurzel ohne Objekt ab', () => expect(parseCanvas('[]')).toEqual({ ok: false, reason: 'shape' }))
  it('nimmt leere Datei und {} als leere Canvas', () => {
    expect(parseCanvas('')).toMatchObject({ ok: true, file: { doc: { nodes: [], edges: [] } } })
    expect(parseCanvas('  \n')).toMatchObject({ ok: true, file: { doc: { nodes: [], edges: [] } } })
    expect(parseCanvas('{}')).toMatchObject({ ok: true, file: { doc: { nodes: [], edges: [] } } })
  })
  it('nimmt unbekannte Shape als Wert hin', () => {
    const r = parseCanvas(
      '{"nodes":[{"id":"a","type":"text","text":"","x":0,"y":0,"width":1,"height":1,"styleAttributes":{"shape":"star"}}]}'
    )
    expect(r.ok && r.file.doc.nodes[0]?.styleAttributes?.['shape']).toBe('star')
  })
  it('behält die Schlüsselreihenfolge der Datei', () => {
    const text =
      '{"edges":[{"id":"e","fromNode":"a","fromSide":"right","toNode":"a","toSide":"left"}],"zz":1,"nodes":[{"id":"a","type":"text","text":"t","x":0,"foo":2,"y":0,"width":1,"height":1,"styleAttributes":{"z":1,"shape":"pill","a":2}}]}'
    const r = parseCanvas(text)
    if (!r.ok) throw new Error('nicht gelesen')
    expect(Object.keys(r.file.doc)).toEqual(['edges', 'zz', 'nodes'])
    expect(Object.keys(r.file.doc.nodes[0] ?? {})).toEqual([
      'id',
      'type',
      'text',
      'x',
      'foo',
      'y',
      'width',
      'height',
      'styleAttributes'
    ])
    expect(Object.keys(r.file.doc.nodes[0]?.styleAttributes ?? {})).toEqual(['z', 'shape', 'a'])
    expect(Object.keys(r.file.doc.edges[0] ?? {})).toEqual(['id', 'fromNode', 'fromSide', 'toNode', 'toSide'])
    expect(JSON.stringify(r.file.doc)).toBe(text)
  })
  it('gibt die Pretty-Datei mit JSON.stringify Byte für Byte zurück', () => {
    const text = fixture('two-spaces.canvas')
    const r = parseCanvas(text)
    if (!r.ok) throw new Error('nicht gelesen')
    expect(JSON.stringify(r.file.doc, null, '  ').replace(/\n/g, '\r\n') + '\r\n').toBe(text)
  })
  it('legt fehlende Listen hinten an und merkt sich das', () => {
    const r = parseCanvas('{"zz":1}')
    if (!r.ok) throw new Error('nicht gelesen')
    expect(Object.keys(r.file.doc)).toEqual(['zz', 'nodes', 'edges'])
    expect(r.file.layout).toMatchObject({ hadNodes: false, hadEdges: false })
  })
})
