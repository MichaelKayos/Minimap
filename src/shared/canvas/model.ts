/**
 * Das Dateiformat einer Canvas: JSON Canvas 1.0 samt Advanced Canvas 1.0-1.0.
 * Unbekannte Felder bleiben überall erhalten, damit Schreiben nichts verliert.
 */

import type { PreviewSlot } from '../explorer'
import type { FileProblem } from '../file-problem'

export type Side = 'top' | 'right' | 'bottom' | 'left'
type End = 'none' | 'arrow'

export interface CanvasNode {
  id: string
  type: 'text' | 'file' | 'link' | 'group'
  x: number
  y: number
  width: number
  height: number
  color?: string
  text?: string
  file?: string
  subpath?: string
  url?: string
  label?: string
  background?: string
  backgroundStyle?: string
  zIndex?: number
  collapsed?: boolean
  dynamicHeight?: boolean
  ratio?: number
  styleAttributes?: Record<string, unknown>
  [key: string]: unknown
}

export interface CanvasEdge {
  id: string
  fromNode: string
  toNode: string
  fromSide?: Side
  toSide?: Side
  fromEnd?: End
  toEnd?: End
  fromFloating?: boolean
  toFloating?: boolean
  color?: string
  label?: string
  styleAttributes?: Record<string, unknown>
  [key: string]: unknown
}

export interface CanvasDoc {
  nodes: CanvasNode[]
  edges: CanvasEdge[]
  metadata?: { version?: string; [key: string]: unknown }
  [key: string]: unknown
}

/** Wie die Datei im Text aussah, damit ein Schreiben sie Byte für Byte wieder so ablegt. */
export interface TextLayout {
  style: 'obsidian' | 'pretty' | 'compact'
  /** Tabulator oder n Leerzeichen; bei compact leer. */
  indent: string
  newline: '\n' | '\r\n'
  finalNewline: boolean
  hadNodes: boolean
  hadEdges: boolean
}

export interface CanvasFile {
  doc: CanvasDoc
  layout: TextLayout
}

export type ParseResult = { ok: true; file: CanvasFile } | { ok: false; reason: 'json' | 'shape' }

/** Die Version, die Advanced Canvas in `metadata.version` schreibt. */
export const ADVANCED_VERSION = '1.0-1.0'

/** So schreibt Obsidian selbst; gilt für neue und leere Dateien. */
export const DEFAULT_LAYOUT: TextLayout = {
  style: 'obsidian',
  indent: '\t',
  newline: '\n',
  finalNewline: false,
  hadNodes: true,
  hadEdges: true
}

// Bekannte Werte aus Advanced Canvas, Standard jeweils zuerst. Fremde Werte bleiben als Text erhalten.
export const SHAPES = [
  'rectangle',
  'pill',
  'diamond',
  'parallelogram',
  'circle',
  'predefined-process',
  'document',
  'database'
] as const
export const BORDERS = ['solid', 'dashed', 'dotted', 'invisible'] as const
export const TEXT_ALIGNS = ['left', 'center', 'right'] as const
export const PATHS = ['solid', 'long-dashed', 'short-dashed', 'dotted'] as const
export const ARROWS = [
  'triangle',
  'triangle-outline',
  'thin-triangle',
  'halved-triangle',
  'diamond',
  'diamond-outline',
  'circle',
  'circle-outline',
  'blunt'
] as const
export const PATHFINDING = ['bezier', 'direct', 'square', 'a-star'] as const

/** So groß darf eine Canvas sein, die die App bearbeitet. */
export const CANVAS_EDIT_BYTES = 20 * 1024 * 1024

/** Die Datei einer Canvas, wie der Hauptprozess sie sieht. Die Oberfläche prüft den Inhalt. */
export type CanvasState =
  | { kind: 'text'; text: string; hash: string }
  | { kind: 'tooLarge' }
  | { kind: 'unavailable'; reason: 'missing' | 'outside' | 'unreadable' }

export interface CanvasUpdate {
  slot: PreviewSlot
  path: string
  state: CanvasState
}

export type CanvasSaveResult =
  | { kind: 'saved'; hash: string }
  /** Die Datei weicht von `baseHash` ab; nichts wurde geschrieben. */
  | { kind: 'changed'; state: CanvasState }
  /** Warum nicht, als Daten (technik/164); `missing`: Die Datei ist fort. */
  | ({ kind: 'failed' } & FileProblem)
