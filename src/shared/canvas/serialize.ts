/** Schreibt eine Canvas so zurück, wie ihre Datei aussah (Stil, Einrückung, Zeilenende). */
import { withEol } from '../text-shape'
import type { CanvasDoc, CanvasFile } from './model'

/** Nur weglassen, was in der Datei fehlte und noch leer ist. */
function visibleDoc(doc: CanvasDoc, hadNodes: boolean, hadEdges: boolean): Record<string, unknown> {
  const out: Record<string, unknown> = {}
  for (const [key, value] of Object.entries(doc)) {
    const empty = Array.isArray(value) && value.length === 0
    if (key === 'nodes' && !hadNodes && empty) continue
    if (key === 'edges' && !hadEdges && empty) continue
    out[key] = value
  }
  return out
}

/** Obsidian: Tabulator, kein Leerzeichen nach dem Doppelpunkt, Knoten und Kanten je eine Zeile. */
function obsidian(root: Record<string, unknown>, indent: string): string {
  const entries = Object.entries(root)
  if (entries.length === 0) return '{}'
  const lines = entries.map(([key, value]) => {
    const head = `${indent}${JSON.stringify(key)}:`
    if ((key === 'nodes' || key === 'edges') && Array.isArray(value) && value.length > 0) {
      const items = value.map((item) => `${indent}${indent}${JSON.stringify(item)}`)
      return `${head}[\n${items.join(',\n')}\n${indent}]`
    }
    return head + JSON.stringify(value)
  })
  return `{\n${lines.join(',\n')}\n}`
}

export function serializeCanvas(file: CanvasFile): string {
  const { doc, layout } = file
  const root = visibleDoc(doc, layout.hadNodes, layout.hadEdges)
  let text: string
  if (layout.style === 'obsidian') text = obsidian(root, layout.indent)
  else if (layout.style === 'pretty') text = JSON.stringify(root, null, layout.indent)
  else text = JSON.stringify(root)
  // Zeilenumbrüche in Zeichenketten sind als \n maskiert, jedes rohe \n ist also Aufbau.
  text = withEol(text, layout.newline)
  return layout.finalNewline ? text + layout.newline : text
}
