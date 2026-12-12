import { describe, expect, it } from 'vitest'
import { type CanvasSaveResult } from '@src/shared/canvas/model'
import { add, doc, find, node, patch, settle, setup, state } from './use-canvas-document.testutil'

describe('Dokument einer Canvas', () => {
  it('zeigt den ersten Stand ohne zu schreiben', async () => {
    const { canvas, calls, advance } = setup()
    expect(canvas.mode.value).toBe('loading')
    canvas.receive(state(doc(node('a'), node('b')), 'h1'))
    expect(canvas.mode.value).toBe('edit')
    expect(canvas.doc.value).toEqual(doc(node('a'), node('b')))
    expect(canvas.dirty.value).toBe(false)
    expect(canvas.notice.value).toBeUndefined()
    await advance(2000)
    expect(calls).toEqual([])
  })

  it('schreibt eine Datei in eigenem Stil nicht, nur weil sie anders aussieht', async () => {
    const { canvas, calls, advance } = setup()
    canvas.receive({ kind: 'text', text: '{"nodes":[ ],   "edges":[]}', hash: 'h1' })
    expect(canvas.dirty.value).toBe(false)
    await advance(2000)
    expect(calls).toEqual([])
  })

  it('speichert 500 ms nach der letzten Änderung, nicht vorher', async () => {
    const { canvas, calls, advance, written } = setup(doc(node('a')))
    canvas.apply(patch('a', { x: 10 }))
    expect(canvas.dirty.value).toBe(true)
    await advance(300)
    canvas.apply(patch('a', { x: 20 }))
    await advance(499)
    expect(calls).toEqual([])
    await advance(1)
    expect(calls).toHaveLength(1)
    expect(calls[0]).toMatchObject({ baseHash: 'h1', create: false })
    expect(find(written(0), 'a')?.x).toBe(20)
    expect(canvas.dirty.value).toBe(false)
    await advance(2000)
    expect(calls).toHaveLength(1)
  })

  it('übernimmt eigenen gespeicherten Stand vom Wächter ohne Neuladen', async () => {
    const { canvas, calls, advance } = setup(doc(node('a')))
    canvas.apply(patch('a', { x: 10 }))
    await advance(500)
    const shown = canvas.doc.value
    canvas.receive({ kind: 'text', text: calls[0]?.text ?? '', hash: 'eigen1' })
    expect(canvas.doc.value).toBe(shown)
    expect(canvas.dirty.value).toBe(false)
    await advance(2000)
    expect(calls).toHaveLength(1)
  })

  it('ein später Widerhall eines älteren eigenen Schreibens setzt nichts zurück', async () => {
    const { canvas, calls, advance } = setup(doc(node('a')))
    canvas.apply(patch('a', { x: 10 }))
    await advance(500)
    canvas.apply(patch('a', { x: 20 }))
    await advance(500)
    expect(calls).toHaveLength(2)
    // Der Wächter las die Datei noch vor dem zweiten Schreiben.
    canvas.receive({ kind: 'text', text: calls[0]?.text ?? '', hash: 'eigen1' })
    expect(find(canvas.doc.value, 'a')?.x).toBe(20)
    canvas.receive({ kind: 'text', text: calls[1]?.text ?? '', hash: 'eigen2' })
    expect(find(canvas.doc.value, 'a')?.x).toBe(20)
    await advance(2000)
    expect(calls).toHaveLength(2)
  })

  it('ein Stand, den das eigene Schreiben ersetzt hat, kommt zu spät und setzt nichts zurück', async () => {
    const { canvas, calls, results, advance } = setup(doc(node('a'), node('b')))
    let answer: (result: CanvasSaveResult) => void = () => undefined
    const theirs = state(doc(node('a'), node('b', { text: 'neu' })), 'h2')
    results.push({ kind: 'changed', state: theirs })
    results.push(new Promise<CanvasSaveResult>((resolve) => (answer = resolve)))
    canvas.apply(patch('a', { x: 10 }))
    await advance(500)
    // Zusammengeführt, der zweite Versuch läuft noch; da meldet der Wächter den Stand von außen.
    expect(calls).toHaveLength(2)
    canvas.receive(theirs)
    answer({ kind: 'saved', hash: 'e' })
    await settle()
    expect(find(canvas.doc.value, 'a')?.x).toBe(10)
    expect(find(canvas.doc.value, 'b')?.text).toBe('neu')
    canvas.receive({ kind: 'text', text: calls[1]?.text ?? '', hash: 'e' })
    expect(find(canvas.doc.value, 'a')?.x).toBe(10)
    expect(canvas.dirty.value).toBe(false)
    // Kommt er nach dem Widerhall noch einmal, ist das eine echte Rückkehr.
    canvas.receive(theirs)
    expect(find(canvas.doc.value, 'a')?.x).toBe(0)
  })

  it('derselbe Stand noch einmal während des Schreibens setzt nichts zurück', async () => {
    const { canvas, calls, results, advance } = setup(doc(node('a')))
    const theirs = state(doc(node('a'), node('b')), 'h2')
    canvas.receive(theirs)
    let answer: (result: CanvasSaveResult) => void = () => undefined
    results.push(new Promise<CanvasSaveResult>((resolve) => (answer = resolve)))
    canvas.apply(patch('a', { x: 10 }))
    await advance(500)
    expect(calls).toHaveLength(1)
    // Gleiche Bytes, neue Änderungszeit: Der Wächter meldet sie erneut.
    canvas.receive(theirs)
    answer({ kind: 'saved', hash: 'e' })
    await settle()
    expect(find(canvas.doc.value, 'a')?.x).toBe(10)
    expect(canvas.dirty.value).toBe(false)
    canvas.receive({ kind: 'text', text: calls[0]?.text ?? '', hash: 'e' })
    expect(find(canvas.doc.value, 'a')?.x).toBe(10)
  })

  it('nimmt den Widerhall des letzten eigenen Schreibens, wenn zwischendurch ein alter Stand kam', async () => {
    const { canvas, calls, advance } = setup(doc(node('a')))
    canvas.apply(patch('a', { x: 10 }))
    await advance(500)
    canvas.apply(patch('a', { x: 20 }))
    await advance(500)
    expect(calls).toHaveLength(2)
    // Ein Stand von vor beiden Schreibvorgängen, den die App nicht kennt.
    canvas.receive(state(doc(node('a', { x: 5 })), 'alt'))
    expect(find(canvas.doc.value, 'a')?.x).toBe(5)
    canvas.receive({ kind: 'text', text: calls[1]?.text ?? '', hash: 'eigen2' })
    expect(find(canvas.doc.value, 'a')?.x).toBe(20)
    expect(canvas.dirty.value).toBe(false)
  })

  it('übernimmt Änderung von außen ohne eigene Änderungen', async () => {
    const { canvas, calls, advance } = setup(doc(node('a')))
    const theirs = doc(node('a', { text: 'neu' }), node('c'))
    canvas.receive(state(theirs, 'h2'))
    expect(canvas.doc.value).toEqual(theirs)
    expect(canvas.notice.value).toBeUndefined()
    expect(canvas.dirty.value).toBe(false)
    await advance(2000)
    expect(calls).toEqual([])
  })

  it('führt bei Konflikt zusammen und speichert erneut', async () => {
    // Ohne Feldkonflikt: kein Hinweis.
    {
      const { canvas, calls, results, advance, written } = setup(doc(node('a')))
      canvas.apply(add(node('b')))
      results.push({ kind: 'changed', state: state(doc(node('a'), node('c')), 'h2') })
      await advance(500)
      expect(calls).toHaveLength(2)
      expect(calls[1]).toMatchObject({ baseHash: 'h2', create: false })
      expect(
        written(1)
          .nodes.map((n) => n.id)
          .sort()
      ).toEqual(['a', 'b', 'c'])
      expect(canvas.doc.value?.nodes.map((n) => n.id).sort()).toEqual(['a', 'b', 'c'])
      expect(canvas.notice.value).toBeUndefined()
      expect(canvas.dirty.value).toBe(false)
    }
    // Dasselbe Feld beiderseits: außen gewinnt, mit Hinweis.
    {
      const { canvas, calls, results, advance, written } = setup(doc(node('a')))
      canvas.apply(patch('a', { text: 'mein' }))
      canvas.apply(add(node('b')))
      results.push({ kind: 'changed', state: state(doc(node('a', { text: 'fremd' }), node('c')), 'h2') })
      await advance(500)
      expect(calls).toHaveLength(2)
      expect(
        written(1)
          .nodes.map((n) => n.id)
          .sort()
      ).toEqual(['a', 'b', 'c'])
      expect(find(written(1), 'a')?.text).toBe('fremd')
      expect(canvas.notice.value).toMatchObject({
        kind: 'overwritten',
        conflicts: [{ kind: 'node', id: 'a', fields: ['text'] }]
      })
    }
  })

  it('eine Änderung von außen während des Schreibens wartet auf die Antwort', async () => {
    const { canvas, calls, results, advance } = setup(doc(node('a')))
    let answer: (result: CanvasSaveResult) => void = () => undefined
    results.push(new Promise<CanvasSaveResult>((resolve) => (answer = resolve)))
    canvas.apply(patch('a', { x: 10 }))
    await advance(500)
    expect(calls).toHaveLength(1)
    // Außen kommt b dazu, während das Schreiben noch läuft.
    canvas.receive(state(doc(node('a'), node('b')), 'h2'))
    expect(find(canvas.doc.value, 'b')).toBeUndefined()
    answer({ kind: 'changed', state: state(doc(node('a'), node('b')), 'h2') })
    await settle()
    await advance(500)
    expect(calls).toHaveLength(2)
    expect(calls[1]?.baseHash).toBe('h2')
    expect(find(canvas.doc.value, 'a')?.x).toBe(10)
    expect(find(canvas.doc.value, 'b')).toBeDefined()
    expect(canvas.dirty.value).toBe(false)
  })

  it('hält Änderungen von außen am gehaltenen Knoten zurück', async () => {
    const { canvas, calls, advance, written } = setup(doc(node('a'), node('b')))
    canvas.hold('a')
    canvas.receive(state(doc(node('a', { x: 99 }), node('b', { text: 'neu' })), 'h2'))
    expect(find(canvas.doc.value, 'b')?.text).toBe('neu')
    expect(find(canvas.doc.value, 'a')?.x).toBe(0)
    // Eigene Änderung am gehaltenen Knoten und an einem anderen.
    canvas.apply(patch('a', { text: 'mein' }))
    canvas.apply(add(node('c')))
    await advance(500)
    // Geschrieben wird die Änderung von außen an a, die eigene an a wartet mit.
    expect(calls).toHaveLength(1)
    expect(find(written(0), 'a')).toMatchObject({ x: 99, text: 'a' })
    expect(find(written(0), 'c')).toBeDefined()
    expect(find(canvas.doc.value, 'a')?.x).toBe(0)

    canvas.hold(undefined)
    expect(find(canvas.doc.value, 'a')).toMatchObject({ x: 99, text: 'mein' })
    expect(canvas.notice.value).toBeUndefined()
    await advance(500)
    expect(calls).toHaveLength(2)
    expect(find(written(1), 'a')).toMatchObject({ x: 99, text: 'mein' })
    expect(canvas.dirty.value).toBe(false)
  })

  it('pausiert bei ungültigem Stand von außen', async () => {
    const { canvas, calls, advance, written } = setup(doc(node('a')))
    canvas.apply(patch('a', { x: 10 }))
    const shown = canvas.doc.value
    canvas.receive({ kind: 'text', text: '{"nodes":[{"id":"a"', hash: 'h2' })
    expect(canvas.notice.value).toEqual({ kind: 'invalid' })
    expect(canvas.doc.value).toBe(shown)
    expect(canvas.mode.value).toBe('edit')
    await advance(2000)
    expect(calls).toEqual([])
    expect(await canvas.flush()).toBe(false)
    expect(calls).toEqual([])

    // Wieder gültig: zusammenführen mit dem letzten gültigen Stand, weiter speichern.
    canvas.receive(state(doc(node('a'), node('c')), 'h3'))
    expect(canvas.notice.value).toBeUndefined()
    expect(find(canvas.doc.value, 'a')?.x).toBe(10)
    expect(find(canvas.doc.value, 'c')).toBeDefined()
    await advance(500)
    expect(calls).toHaveLength(1)
    expect(calls[0]?.baseHash).toBe('h3')
    expect(written(0).nodes.map((n) => n.id)).toEqual(['a', 'c'])
  })
})
