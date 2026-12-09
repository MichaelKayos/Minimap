/** Liest den Text einer .canvas-Datei und merkt sich, wie er aussah. */
import * as v from 'valibot'
import { DEFAULT_LAYOUT } from './model'
import { stripBom } from '../text-shape'
import type { CanvasDoc, ParseResult, TextLayout } from './model'

const sides = v.picklist(['top', 'right', 'bottom', 'left'])
const ends = v.picklist(['none', 'arrow'])
const styleAttributes = v.record(v.string(), v.unknown())

// looseObject: Unbekanntes bleibt stehen. Zahlen nicht nur ganzzahlig, Claude schreibt Kommazahlen.
const node = v.looseObject({
  id: v.string(),
  type: v.picklist(['text', 'file', 'link', 'group']),
  x: v.number(),
  y: v.number(),
  width: v.number(),
  height: v.number(),
  color: v.optional(v.string()),
  text: v.optional(v.string()),
  file: v.optional(v.string()),
  subpath: v.optional(v.string()),
  url: v.optional(v.string()),
  label: v.optional(v.string()),
  background: v.optional(v.string()),
  backgroundStyle: v.optional(v.string()),
  zIndex: v.optional(v.number()),
  collapsed: v.optional(v.boolean()),
  dynamicHeight: v.optional(v.boolean()),
  ratio: v.optional(v.number()),
  styleAttributes: v.optional(styleAttributes),
})

const edge = v.looseObject({
  id: v.string(),
  fromNode: v.string(),
  toNode: v.string(),
  fromSide: v.optional(sides),
  toSide: v.optional(sides),
  fromEnd: v.optional(ends),
  toEnd: v.optional(ends),
  fromFloating: v.optional(v.boolean()),
  toFloating: v.optional(v.boolean()),
  color: v.optional(v.string()),
  label: v.optional(v.string()),
  styleAttributes: v.optional(styleAttributes),
})

const doc = v.looseObject({
  nodes: v.optional(v.array(node)),
  edges: v.optional(v.array(edge)),
  metadata: v.optional(v.looseObject({ version: v.optional(v.string()) })),
})

/** Stil, Einrückung und Zeilenende aus dem Text ablesen. */
function detectLayout(text: string, raw: Record<string, unknown>): TextLayout {
  const finalNewline = text.endsWith('\n')
  const newline = text.includes('\r\n') ? '\r\n' : '\n'
  const body = text.replace(/\r?\n$/, '')
  const rest = { newline, finalNewline, hadNodes: 'nodes' in raw, hadEdges: 'edges' in raw } as const
  const lines = body.split(/\r?\n/)
  if (lines.length < 2) return { style: 'compact', indent: '', ...rest }
  const second = lines[1] ?? ''
  const indent = /^[ \t]*/.exec(second)?.[0] ?? ''
  const colon = second.indexOf(':')
  const style = colon >= 0 && second[colon + 1] !== ' ' ? 'obsidian' : 'pretty'
  return { style, indent, ...rest }
}

export function parseCanvas(text: string): ParseResult {
  if (text.trim() === '') return { ok: true, file: { doc: { nodes: [], edges: [] }, layout: { ...DEFAULT_LAYOUT } } }
  let raw: unknown
  try {
    // Eine Marke am Anfang (Editor) gehört nicht zum JSON.
    raw = JSON.parse(stripBom(text))
  } catch {
    return { ok: false, reason: 'json' }
  }
  if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) return { ok: false, reason: 'shape' }
  if (!v.safeParse(doc, raw).success) return { ok: false, reason: 'shape' }
  // Nur geprüft, nicht umgebaut: valibot ordnet die Schlüssel um, die Datei soll ihre Reihenfolge behalten.
  const root = raw as Record<string, unknown>
  const layout = detectLayout(text, root)
  // Fehlende Listen hängen hinten an; hadNodes/hadEdges lassen sie beim Schreiben wieder weg.
  root['nodes'] ??= []
  root['edges'] ??= []
  return { ok: true, file: { doc: root as CanvasDoc, layout } }
}
