import { type CanvasDoc, type CanvasNode, type CanvasSaveResult } from '@src/shared/canvas/model'
import { parseCanvas } from '@src/shared/canvas/parse'
import { serializeCanvas } from '@src/shared/canvas/serialize'
import { createCanvasDocument } from '@src/renderer/src/composables/use-canvas-document'

// Gemeinsamer Aufbau der Tests von createCanvasDocument (use-canvas-document*.test.ts).

// Stil der Texte wie in einer Datei von Obsidian.
const seed = parseCanvas('{\n\t"nodes":[],\n\t"edges":[]\n}')
if (!seed.ok) throw new Error('Saat ungültig')
const layout = seed.file.layout

export function node(id: string, extra: Partial<CanvasNode> = {}): CanvasNode {
  return { id, type: 'text', x: 0, y: 0, width: 100, height: 50, text: id, ...extra }
}

export function doc(...nodes: CanvasNode[]): CanvasDoc {
  return { nodes, edges: [] }
}

function text(d: CanvasDoc): string {
  return serializeCanvas({ doc: d, layout })
}

export function state(d: CanvasDoc, hash: string) {
  return { kind: 'text' as const, text: text(d), hash }
}

/** Ändert Felder eines Knotens, wie es die Bearbeitungsschritte tun. */
export function patch(id: string, fields: Partial<CanvasNode>) {
  return (d: CanvasDoc): CanvasDoc => ({ ...d, nodes: d.nodes.map((n) => (n.id === id ? { ...n, ...fields } : n)) })
}

export function add(n: CanvasNode) {
  return (d: CanvasDoc): CanvasDoc => ({ ...d, nodes: [...d.nodes, n] })
}

export function find(d: CanvasDoc | undefined, id: string): CanvasNode | undefined {
  return d?.nodes.find((n) => n.id === id)
}

/** Lässt alle schon erfüllten Versprechen ablaufen. */
export const settle = () => new Promise((resolve) => setTimeout(resolve, 0))

/**
 * Eine Canvas mit Uhr zum Weiterdrehen und einem `save`, das Antworten der
 * Reihe nach aus `results` nimmt (sonst `saved` mit `eigen<n>`).
 */
export function setup(first?: CanvasDoc) {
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
