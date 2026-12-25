/**
 * Ein Whiteboard (app-whiteboards/02, Begriff in `GLOSSARY.md`): was über der App gezeichnet ist. Unveränderlich, jede
 * Funktion liefert das nächste. Koordinaten in CSS-Pixeln ab der linken oberen Ecke der Fläche unter der Titelzeile.
 */
import { newId } from '../canvas/edit'
import type { Stroke, StrokeTool } from './stroke'

/** Womit das schnelle Zeichnen selbst zeichnet; andere Werkzeuge zeigt es nur. */
export type QuickTool = Extract<StrokeTool, 'pen' | 'arrow'>

/** Eine Notiz (app-whiteboards/03); `x` und `y` sind ihre linke obere Ecke. */
export interface Note {
  readonly id: string
  readonly x: number
  readonly y: number
  readonly text: string
}

export interface Board {
  readonly strokes: readonly Stroke[]
  readonly notes: readonly Note[]
}

/** Die Farben des Stifts. Sie sind Daten der Zeichnung, nicht der Gestaltung der App. */
export const INKS = { white: '#eef2fa', blue: '#97baff', yellow: '#ffd15c', red: '#ff747d' } as const

/** Der feste Stil von Stift und Pfeil. */
export const QUICK_STYLE = { width: 4, opacity: 100, tip: 'round' } as const satisfies Partial<Stroke>

export const NOTE_SIZE = { width: 200, height: 120 } as const

export const emptyBoard: Board = { strokes: [], notes: [] }

export const isEmpty = (board: Board): boolean => board.strokes.length === 0 && board.notes.length === 0

const freshId = (board: Board): string => newId(new Set([...board.strokes, ...board.notes].map(({ id }) => id)))

export function withStroke(board: Board, stroke: Omit<Stroke, 'id'>): Board {
  return { ...board, strokes: [...board.strokes, { id: freshId(board), ...stroke }] }
}

export function withNote(board: Board, note: Omit<Note, 'id'>): Board {
  return { ...board, notes: [...board.notes, { id: freshId(board), ...note }] }
}

export function withNoteChange(board: Board, id: string, change: Partial<Omit<Note, 'id'>>): Board {
  return { ...board, notes: board.notes.map((note) => (note.id === id ? { ...note, ...change } : note)) }
}

const added = <T extends { id: string }>(base: readonly T[], more: readonly T[]): readonly T[] => {
  const known = new Set(base.map(({ id }) => id))
  const fresh = more.filter(({ id }) => !known.has(id))
  return fresh.length ? [...base, ...fresh] : base
}

/** `base` und was `more` darüber hinaus zeigt; ohne Neues bleibt es `base`. */
export function united(base: Board, more: Board): Board {
  const strokes = added(base.strokes, more.strokes)
  const notes = added(base.notes, more.notes)
  return strokes === base.strokes && notes === base.notes ? base : { strokes, notes }
}

/** Die Felder, die sich von `from` nach `to` änderten. */
function changes<T extends object>(from: T, to: T): Partial<T> {
  if (from === to) return {}
  const before = from as Readonly<Record<string, unknown>>
  return Object.fromEntries(Object.entries(to).filter(([key, value]) => value !== before[key])) as Partial<T>
}

function followed<T extends { id: string }>(base: readonly T[], from: readonly T[], to: readonly T[]): readonly T[] {
  if (from === to) return base
  const before = new Map(from.map((item) => [item.id, item]))
  const after = new Map(to.map((item) => [item.id, item]))
  const known = new Set(base.map(({ id }) => id))
  const kept = base.flatMap((item) => {
    const old = before.get(item.id)
    const now = after.get(item.id)
    if (!old) return [item]
    return now ? [{ ...item, ...changes(old, now) }] : []
  })
  // Was in `base` fehlt, ist neu oder dort gelöscht; seitdem geändert bleibt es.
  const more = to.filter((item) => {
    const old = before.get(item.id)
    return !known.has(item.id) && (!old || Object.keys(changes(old, item)).length > 0)
  })
  return [...kept, ...more]
}

/**
 * `base` und darauf, was sich von `from` nach `to` änderte: Während des Schreibens wurde weitergezeichnet, und die Datei
 * enthält inzwischen mehr als `from`.
 */
export function rebased(base: Board, { from, to }: { from: Board; to: Board }): Board {
  const strokes = followed(base.strokes, from.strokes, to.strokes)
  const notes = followed(base.notes, from.notes, to.notes)
  return strokes === base.strokes && notes === base.notes ? base : { strokes, notes }
}

export function withoutNote(board: Board, id: string): Board {
  return { ...board, notes: board.notes.filter((note) => note.id !== id) }
}
