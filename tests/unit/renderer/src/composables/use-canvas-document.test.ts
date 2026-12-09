import { describe, expect, it } from 'vitest'
import {
  CANVAS_EDIT_BYTES,
  type CanvasDoc,
  type CanvasNode,
  type CanvasSaveResult
} from '../../../../../src/shared/canvas/model'
import { parseCanvas } from '../../../../../src/shared/canvas/parse'
import { serializeCanvas } from '../../../../../src/shared/canvas/serialize'
import { createCanvasDocument } from '../../../../../src/renderer/src/composables/use-canvas-document'

// Stil der Texte wie in einer Datei von Obsidian.
const seed = parseCanvas('{\n\t"nodes":[],\n\t"edges":[]\n}')
if (!seed.ok) throw new Error('Saat ungültig')
const layout = seed.file.layout

function node(id: string, extra: Partial<CanvasNode> = {}): CanvasNode {
  return { id, type: 'text', x: 0, y: 0, width: 100, height: 50, text: id, ...extra }
}

function doc(...nodes: CanvasNode[]): CanvasDoc {
  return { nodes, edges: [] }
}

function text(d: CanvasDoc): string {
  return serializeCanvas({ doc: d, layout })
}

function state(d: CanvasDoc, hash: string) {
  return { kind: 'text' as const, text: text(d), hash }
}

/** Ändert Felder eines Knotens, wie es die Bearbeitungsschritte tun. */
function patch(id: string, fields: Partial<CanvasNode>) {
  return (d: CanvasDoc): CanvasDoc => ({ ...d, nodes: d.nodes.map((n) => (n.id === id ? { ...n, ...fields } : n)) })
}

function add(n: CanvasNode) {
  return (d: CanvasDoc): CanvasDoc => ({ ...d, nodes: [...d.nodes, n] })
}

function find(d: CanvasDoc | undefined, id: string): CanvasNode | undefined {
  return d?.nodes.find((n) => n.id === id)
}

/** Lässt alle schon erfüllten Versprechen ablaufen. */
const settle = () => new Promise((resolve) => setTimeout(resolve, 0))

/**
 * Eine Canvas mit Uhr zum Weiterdrehen und einem `save`, das Antworten der
 * Reihe nach aus `results` nimmt (sonst `saved` mit `eigen<n>`).
 */
function setup(first?: CanvasDoc) {
  let now = 0
  const timers: { at: number; fn: () => void; live: boolean }[] = []
  const calls: { text: string; baseHash: string; create: boolean }[] = []
  const results: (CanvasSaveResult | Promise<CanvasSaveResult>)[] = []
  const canvas = createCanvasDocument({
    save(t, baseHash, create) {
      calls.push({ text: t, baseHash, create })
      return Promise.resolve(results.shift() ?? { kind: 'saved', hash: `eigen${calls.length}` })
    },
    setTimer(fn, ms) {
      const timer = { at: now + ms, fn, live: true }
      timers.push(timer)
      return () => {
        timer.live = false
      }
    }
  })
  async function advance(ms: number) {
    const until = now + ms
    for (;;) {
      const due = timers.filter((t) => t.live && t.at <= until).sort((a, b) => a.at - b.at)[0]
      if (!due) break
      due.live = false
      now = due.at
      due.fn()
      await settle()
    }
    now = until
    await settle()
  }
  const written = (i: number): CanvasDoc => {
    const parsed = parseCanvas(calls[i]?.text ?? '')
    if (!parsed.ok) throw new Error('geschriebener Text ungültig')
    return parsed.file.doc
  }
  if (first) canvas.receive(state(first, 'h1'))
  return { canvas, calls, results, advance, written }
}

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

  it('zeigt invalidAtStart bei ungültigem ersten Stand', async () => {
    const { canvas, calls, advance } = setup()
    canvas.receive({ kind: 'text', text: '{"nodes":', hash: 'h1' })
    expect(canvas.mode.value).toBe('invalidAtStart')
    expect(canvas.doc.value).toBeUndefined()
    canvas.apply(add(node('b')))
    await advance(2000)
    expect(calls).toEqual([])
    // Ist die Datei fertig geschrieben, geht es los.
    canvas.receive(state(doc(node('a')), 'h2'))
    expect(canvas.mode.value).toBe('edit')
    expect(canvas.doc.value).toEqual(doc(node('a')))
  })

  it('zeigt unavailable, wenn die Datei beim Öffnen fehlt', () => {
    const { canvas } = setup()
    canvas.receive({ kind: 'unavailable', reason: 'missing' })
    expect(canvas.mode.value).toBe('unavailable')
    expect(canvas.doc.value).toBeUndefined()
  })

  it('hört bei gelöschter Datei auf zu speichern', async () => {
    const { canvas, calls, advance, written } = setup(doc(node('a')))
    canvas.apply(patch('a', { x: 10 }))
    canvas.receive({ kind: 'unavailable', reason: 'missing' })
    expect(canvas.notice.value).toEqual({ kind: 'deleted' })
    expect(find(canvas.doc.value, 'a')?.x).toBe(10)
    await advance(2000)
    expect(calls).toEqual([])

    await canvas.restore()
    expect(calls).toHaveLength(1)
    expect(calls[0]).toMatchObject({ baseHash: '', create: true })
    expect(find(written(0), 'a')?.x).toBe(10)
    expect(canvas.notice.value).toBeUndefined()

    canvas.apply(patch('a', { x: 20 }))
    await advance(500)
    expect(calls[1]).toMatchObject({ baseHash: 'eigen1', create: false })
  })

  it('merkt beim Schreiben, dass die Datei fehlt', async () => {
    const { canvas, calls, results, advance } = setup(doc(node('a')))
    results.push({ kind: 'failed', reason: 'missing', entry: 'a.canvas' })
    canvas.apply(patch('a', { x: 10 }))
    await advance(500)
    expect(canvas.notice.value).toEqual({ kind: 'deleted' })
    canvas.apply(patch('a', { x: 20 }))
    await advance(2000)
    expect(calls).toHaveLength(1)
  })

  it('meldet ein gescheitertes Schreiben und versucht es bei der nächsten Änderung erneut', async () => {
    const { canvas, calls, results, advance } = setup(doc(node('a')))
    results.push({ kind: 'failed', reason: 'locked', entry: 'a.canvas' })
    canvas.apply(patch('a', { x: 10 }))
    await advance(500)
    expect(canvas.notice.value).toEqual({
      kind: 'saveFailed',
      message: 'a.canvas: Ein anderes Programm hält die Datei.'
    })
    expect(canvas.dirty.value).toBe(true)
    await advance(2000)
    expect(calls).toHaveLength(1)
    canvas.apply(patch('a', { x: 20 }))
    await advance(500)
    expect(calls).toHaveLength(2)
    expect(canvas.notice.value).toBeUndefined()
    expect(canvas.dirty.value).toBe(false)
  })

  it('nur lesen über CANVAS_EDIT_BYTES', () => {
    {
      const { canvas } = setup()
      canvas.receive({ kind: 'tooLarge' })
      expect(canvas.mode.value).toBe('tooLarge')
      expect(canvas.doc.value).toBeUndefined()
    }
    {
      const { canvas } = setup()
      canvas.receive({ kind: 'text', text: ' '.repeat(CANVAS_EDIT_BYTES + 1), hash: 'h1' })
      expect(canvas.mode.value).toBe('tooLarge')
      expect(canvas.doc.value).toBeUndefined()
    }
    // Wächst sie erst beim Bearbeiten darüber, bleibt der letzte Stand zu sehen.
    {
      const { canvas } = setup(doc(node('a')))
      canvas.receive({ kind: 'tooLarge' })
      expect(canvas.mode.value).toBe('readOnly')
      expect(canvas.doc.value).toEqual(doc(node('a')))
      canvas.apply(patch('a', { x: 10 }))
      expect(find(canvas.doc.value, 'a')?.x).toBe(0)
    }
  })

  it('undo nimmt nur eigene Schritte zurück', async () => {
    const { canvas, calls, advance, written } = setup(doc(node('a'), node('b')))
    canvas.apply(patch('a', { x: 50 }))
    canvas.receive(state(doc(node('a'), node('b', { text: 'neu' })), 'h2'))
    expect(find(canvas.doc.value, 'a')?.x).toBe(50)
    canvas.undo()
    expect(find(canvas.doc.value, 'a')?.x).toBe(0)
    expect(find(canvas.doc.value, 'b')?.text).toBe('neu')
    canvas.redo()
    expect(find(canvas.doc.value, 'a')?.x).toBe(50)
    expect(find(canvas.doc.value, 'b')?.text).toBe('neu')
    canvas.undo()
    // Rückgängig speichert wie jede Änderung; hier gleicht es der Datei, also nichts.
    await advance(500)
    expect(calls).toEqual([])
    canvas.redo()
    await advance(500)
    expect(find(written(0), 'a')?.x).toBe(50)
    // Eine neue Änderung verwirft Wiederholen.
    canvas.undo()
    canvas.apply(patch('b', { x: 5 }))
    canvas.redo()
    expect(find(canvas.doc.value, 'a')?.x).toBe(0)
  })

  it('fasst einen Textfeld-Schritt zu einem Rückgängig zusammen', () => {
    const { canvas } = setup(doc(node('a')))
    canvas.apply(patch('a', { x: 10 }))
    canvas.apply(patch('a', { text: 'H' }), { undoGroup: 'feld' })
    canvas.apply(patch('a', { text: 'Ha' }), { undoGroup: 'feld' })
    canvas.apply(patch('a', { text: 'Hal' }), { undoGroup: 'feld' })
    canvas.undo()
    expect(find(canvas.doc.value, 'a')).toMatchObject({ x: 10, text: 'a' })
    canvas.undo()
    expect(find(canvas.doc.value, 'a')).toMatchObject({ x: 0, text: 'a' })
    canvas.redo()
    canvas.redo()
    expect(find(canvas.doc.value, 'a')).toMatchObject({ x: 10, text: 'Hal' })
  })

  it('ein neuer Dateiknoten und sein berichtigter Pfad sind ein Rückgängig', () => {
    const { canvas } = setup(doc(node('a')))
    canvas.apply(add(node('f', { type: 'file', file: 'notes/a.md' })), { undoGroup: 'file:1' })
    canvas.apply(patch('f', { file: 'a.md' }), { undoGroup: 'file:1' })
    expect(find(canvas.doc.value, 'f')?.file).toBe('a.md')
    canvas.undo()
    expect(find(canvas.doc.value, 'f')).toBeUndefined()
    canvas.redo()
    expect(find(canvas.doc.value, 'f')?.file).toBe('a.md')
  })

  it('flush schreibt sofort', async () => {
    const { canvas, calls, results, advance } = setup(doc(node('a')))
    expect(await canvas.flush()).toBe(true)
    expect(calls).toEqual([])
    canvas.apply(patch('a', { x: 10 }))
    expect(await canvas.flush()).toBe(true)
    expect(calls).toHaveLength(1)
    await advance(2000)
    expect(calls).toHaveLength(1)

    results.push({ kind: 'failed', reason: 'locked', entry: 'a.canvas' })
    canvas.apply(patch('a', { x: 20 }))
    expect(await canvas.flush()).toBe(false)
  })

  describe('Überschriebenes zurückholen', () => {
    /** Eigene Änderung an a.text und außen eine andere: außen gewinnt, der Hinweis bleibt. */
    async function conflict() {
      const ctx = setup(doc(node('a'), node('b')))
      ctx.canvas.apply(patch('a', { text: 'mein', x: 5 }))
      ctx.canvas.receive(state(doc(node('a', { text: 'fremd' }), node('b', { x: 40 })), 'h2'))
      await ctx.advance(0)
      return ctx
    }

    it('der Hinweis trägt den eigenen Stand von vor dem Zusammenführen', async () => {
      const { canvas } = await conflict()
      expect(find(canvas.doc.value, 'a')?.text).toBe('fremd')
      const notice = canvas.notice.value
      expect(notice?.kind).toBe('overwritten')
      if (notice?.kind === 'overwritten') expect(find(notice.mine, 'a')?.text).toBe('mein')
    })

    it('holt nur die Felder des Konflikts zurück und lässt anderes von außen stehen', async () => {
      const { canvas } = await conflict()
      canvas.restoreOverwritten()
      expect(find(canvas.doc.value, 'a')?.text).toBe('mein')
      expect(find(canvas.doc.value, 'b')?.x).toBe(40)
      expect(canvas.notice.value).toBeUndefined()
    })

    it('ist ein eigener Schritt: Rückgängig stellt die fremde Fassung wieder her, und es wird gespeichert', async () => {
      const { canvas, calls, advance, written } = await conflict()
      canvas.restoreOverwritten()
      await advance(500)
      expect(written(calls.length - 1).nodes.find((n) => n.id === 'a')?.text).toBe('mein')
      canvas.undo()
      expect(find(canvas.doc.value, 'a')?.text).toBe('fremd')
    })

    it('löscht ein Feld, das eigene Seite entfernt hat und außen gesetzt wurde', async () => {
      const { canvas, advance } = setup(doc(node('a', { color: '1' })))
      canvas.apply((d) => ({ ...d, nodes: d.nodes.map(({ color: _c, ...rest }) => rest as CanvasNode) }))
      canvas.receive(state(doc(node('a', { color: '3' })), 'h2'))
      await advance(0)
      expect(find(canvas.doc.value, 'a')?.color).toBe('3')
      canvas.restoreOverwritten()
      expect(find(canvas.doc.value, 'a')).not.toHaveProperty('color')
    })

    it('tut nichts ohne diesen Hinweis', () => {
      const { canvas } = setup(doc(node('a')))
      canvas.restoreOverwritten()
      expect(canvas.dirty.value).toBe(false)
    })
  })

  describe('Bearbeiten ruht', () => {
    it('canEdit gilt nur im Stand edit und ohne ruhendes Speichern', async () => {
      const { canvas } = setup()
      expect(canvas.canEdit.value).toBe(false)
      canvas.receive(state(doc(node('a')), 'h1'))
      expect(canvas.canEdit.value).toBe(true)
      canvas.receive({ kind: 'text', text: '{"nodes":[{"id":"a"', hash: 'h2' })
      expect(canvas.canEdit.value).toBe(false)
      canvas.receive(state(doc(node('a')), 'h3'))
      expect(canvas.canEdit.value).toBe(true)
      canvas.receive({ kind: 'unavailable', reason: 'missing' })
      expect(canvas.canEdit.value).toBe(false)
    })

    it('apply, Rückgängig und Wiederholen tun bei ungültiger oder gelöschter Datei nichts', () => {
      const { canvas } = setup(doc(node('a')))
      canvas.apply(patch('a', { x: 10 }))
      canvas.undo()
      canvas.receive({ kind: 'text', text: '{"nodes":[{"id":"a"', hash: 'h2' })
      canvas.apply(patch('a', { x: 20 }))
      canvas.redo()
      expect(find(canvas.doc.value, 'a')?.x).toBe(0)
      canvas.receive(state(doc(node('a')), 'h3'))
      canvas.receive({ kind: 'unavailable', reason: 'missing' })
      canvas.apply(patch('a', { x: 30 }))
      expect(find(canvas.doc.value, 'a')?.x).toBe(0)
    })
  })

  it('tut nach dispose nichts mehr', async () => {
    const { canvas, calls, advance } = setup(doc(node('a')))
    canvas.apply(patch('a', { x: 10 }))
    canvas.dispose()
    await advance(2000)
    canvas.receive(state(doc(node('b')), 'h2'))
    canvas.apply(patch('a', { x: 20 }))
    expect(find(canvas.doc.value, 'a')?.x).toBe(10)
    expect(calls).toEqual([])
  })
})
