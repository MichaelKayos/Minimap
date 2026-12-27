import { describe, expect, it } from 'vitest'
import { applyConnect, asSide, createConnector } from '@src/renderer/src/canvas/connect'
import type { CanvasDoc } from '@src/shared/canvas/model'

const conn = (source: string, sourceHandle: string | null, target: string, targetHandle: string | null) => ({
  source,
  target,
  sourceHandle,
  targetHandle
})

describe('asSide', () => {
  it('kennt die vier Seiten', () => {
    expect(asSide('top')).toBe('top')
    expect(asSide('left')).toBe('left')
    expect(asSide('middle')).toBeUndefined()
    expect(asSide(null)).toBeUndefined()
    expect(asSide(undefined)).toBeUndefined()
  })
})

describe('Kante anlegen', () => {
  it('legt eine Kante an, wenn Vue Flow verbindet', () => {
    const c = createConnector(() => true)
    expect(c.connect(conn('a', 'right', 'b', 'left'))).toEqual({
      kind: 'connect',
      fromNode: 'a',
      fromSide: 'right',
      toNode: 'b',
      toSide: 'left'
    })
  })
  it('legt nichts an: nicht bearbeitbar, auf sich selbst, Anschluss ohne Seite', () => {
    expect(createConnector(() => false).connect(conn('a', 'right', 'b', 'left'))).toBeUndefined()
    expect(createConnector(() => true).connect(conn('a', 'right', 'a', 'left'))).toBeUndefined()
    expect(createConnector(() => true).connect(conn('a', 'x', 'b', 'left'))).toBeUndefined()
    expect(createConnector(() => true).connect(conn('a', 'right', 'b', null))).toBeUndefined()
  })
  it('der Knoten unter dem Zeiger gewinnt gegen den nahen Anschluss eines anderen', () => {
    const c = createConnector(() => true)
    const under = () => ({ node: 'c', side: 'top' as const })
    expect(c.connect(conn('a', 'right', 'b', 'left'), under)).toEqual({
      kind: 'connect',
      fromNode: 'a',
      fromSide: 'right',
      toNode: 'c',
      toSide: 'top'
    })
    // Liegt der Zeiger auf dem Knoten, an dem Vue Flow einrastet, bleibt dessen Anschluss.
    expect(c.connect(conn('a', 'right', 'b', 'left'), () => ({ node: 'b', side: 'top' }))).toEqual({
      kind: 'connect',
      fromNode: 'a',
      fromSide: 'right',
      toNode: 'b',
      toSide: 'left'
    })
    // Kein Knoten unter dem Zeiger: wie Vue Flow verbindet.
    expect(c.connect(conn('a', 'right', 'b', 'left'), () => undefined)).toEqual({
      kind: 'connect',
      fromNode: 'a',
      fromSide: 'right',
      toNode: 'b',
      toSide: 'left'
    })
  })
  it('verbindet beim Loslassen auf dem Knoten vom angefangenen Anschluss aus', () => {
    const c = createConnector(() => true)
    c.connectStart('a', 'bottom')
    expect(c.connectEnd(() => ({ node: 'b', side: 'top' }))).toEqual({
      kind: 'connect',
      fromNode: 'a',
      fromSide: 'bottom',
      toNode: 'b',
      toSide: 'top'
    })
  })
  it('fragt das Ziel nur, wenn eine Kante angefangen wurde', () => {
    const c = createConnector(() => true)
    let asked = 0
    expect(c.connectEnd(() => (asked++, { node: 'b', side: 'top' }))).toBeUndefined()
    expect(asked).toBe(0)
  })
  it('vergisst den Anfang nach dem Loslassen und nach `connect`', () => {
    const c = createConnector(() => true)
    c.connectStart('a', 'bottom')
    c.connectEnd(() => undefined)
    expect(c.connectEnd(() => ({ node: 'b', side: 'top' }))).toBeUndefined()
    c.connectStart('a', 'bottom')
    c.connect(conn('a', 'bottom', 'b', 'top'))
    expect(c.connectEnd(() => ({ node: 'b', side: 'top' }))).toBeUndefined()
  })
  it('merkt sich keinen Anfang ohne Knoten oder mit fremdem Anschluss', () => {
    const c = createConnector(() => true)
    c.connectStart(undefined, 'top')
    expect(c.connectEnd(() => ({ node: 'b', side: 'top' }))).toBeUndefined()
    c.connectStart('a', 'weird')
    expect(c.connectEnd(() => ({ node: 'b', side: 'top' }))).toBeUndefined()
  })
  it('legt auf dem eigenen Knoten keine Kante an', () => {
    const c = createConnector(() => true)
    c.connectStart('a', 'bottom')
    expect(c.connectEnd(() => ({ node: 'a', side: 'top' }))).toBeUndefined()
  })
})

describe('Kante umhängen', () => {
  it('zieht das Ende, das nicht das feste ist', () => {
    const fromTarget = createConnector(() => true)
    fromTarget.reconnectStart('e', 'target')
    expect(fromTarget.reconnect('e', conn('n', 'top', 'm', 'left'))).toEqual({
      kind: 'reconnect',
      edge: 'e',
      end: 'from',
      node: 'n',
      side: 'top'
    })

    const fromSource = createConnector(() => true)
    fromSource.reconnectStart('e', 'source')
    expect(fromSource.reconnect('e', conn('n', 'top', 'm', 'left'))).toEqual({
      kind: 'reconnect',
      edge: 'e',
      end: 'to',
      node: 'm',
      side: 'left'
    })
  })
  it('verwirft den angefangenen Anschluss, wenn das Umhängen beginnt', () => {
    const c = createConnector(() => true)
    c.connectStart('a', 'bottom')
    c.reconnectStart('e', 'source')
    expect(c.connectEnd(() => ({ node: 'b', side: 'top' }))).toEqual({
      kind: 'reconnect',
      edge: 'e',
      end: 'to',
      node: 'b',
      side: 'top'
    })
  })
  it('tut nichts bei anderer Kante, ohne Beginn, ohne Seite oder wenn nicht bearbeitbar', () => {
    const c = createConnector(() => true)
    expect(c.reconnect('e', conn('n', 'top', 'm', 'left'))).toBeUndefined()
    c.reconnectStart('e', 'source')
    expect(c.reconnect('andere', conn('n', 'top', 'm', 'left'))).toBeUndefined()
    c.reconnectStart('e', 'source')
    expect(c.reconnect('e', conn('n', 'top', 'm', 'x'))).toBeUndefined()

    let editable = false
    const locked = createConnector(() => editable)
    locked.reconnectStart('e', 'source')
    editable = true
    expect(locked.reconnect('e', conn('n', 'top', 'm', 'left'))).toBeUndefined()
  })
  it('hängt beim Loslassen auf dem Knoten um', () => {
    const c = createConnector(() => true)
    c.reconnectStart('e', 'target')
    expect(c.connectEnd(() => ({ node: 'x', side: 'right' }))).toEqual({
      kind: 'reconnect',
      edge: 'e',
      end: 'from',
      node: 'x',
      side: 'right'
    })
  })
  it('vergisst das Umhängen nach `reconnectEnd`', () => {
    const c = createConnector(() => true)
    c.reconnectStart('e', 'target')
    c.reconnectEnd()
    expect(c.connectEnd(() => ({ node: 'x', side: 'right' }))).toBeUndefined()
  })
})

describe('applyConnect: was eine gemeldete Kante am Dokument ändert (infrastructure/24)', () => {
  const doc = {
    nodes: [
      { id: 'a', type: 'text', x: 0, y: 0, width: 10, height: 10 },
      { id: 'b', type: 'text', x: 50, y: 0, width: 10, height: 10 },
      { id: 'c', type: 'text', x: 100, y: 0, width: 10, height: 10 }
    ],
    edges: [{ id: 'e1', fromNode: 'a', fromSide: 'right', toNode: 'b', toSide: 'left' }]
  } as CanvasDoc

  it('legt eine neue Kante mit beiden Enden an', () => {
    const next = applyConnect(doc, { kind: 'connect', fromNode: 'b', fromSide: 'right', toNode: 'c', toSide: 'left' })
    expect(next.edges).toHaveLength(2)
    expect(next.edges[1]).toMatchObject({ fromNode: 'b', fromSide: 'right', toNode: 'c', toSide: 'left' })
  })

  it('hängt ein Ende einer Kante an einen anderen Knoten', () => {
    const next = applyConnect(doc, { kind: 'reconnect', edge: 'e1', end: 'to', node: 'c', side: 'top' })
    expect(next.edges).toEqual([{ id: 'e1', fromNode: 'a', fromSide: 'right', toNode: 'c', toSide: 'top' }])
  })
})
