/**
 * Verknüpfte Minimap-Quellen auf einer Canvas (whiteboard-canvas/04, Spec Entscheidungen 4 und 35).
 *
 * Ein Bezug steht als `minimap.ref` an einem Standardknoten, damit die Datei ohne die App lesbar
 * bleibt: Ein Ticket ist ein Dateiknoten auf seine Markdown-Datei, eine Session ein Textknoten.
 * Gespeichert wird nur, was die Quelle findet (Ticket: der Pfad im Knoten; Session: ihre ID), nie
 * Ausgaben, Nachrichten, Titel oder absolute Pfade. Alles andere unter `minimap` bleibt unberührt.
 * Ein unbekannter oder unvollständiger Bezug macht den Knoten zu einem gewöhnlichen Knoten.
 */
import * as v from 'valibot'
import type { CanvasNode } from './model'

type SourceRef = { kind: 'ticket' } | { kind: 'session'; id: string }

/** So lang darf eine Session-ID im Bezug sein; länger ist es keine. */
const MAX_SESSION_ID = 200

const ref = v.variant('kind', [
  v.looseObject({ kind: v.literal('ticket') }),
  v.looseObject({ kind: v.literal('session'), id: v.pipe(v.string(), v.minLength(1), v.maxLength(MAX_SESSION_ID)) })
])
const extension = v.looseObject({ ref })

/** Der Bezug eines Knotens, sonst `undefined`. Ein Ticket nur am Dateiknoten, eine Session nur am Textknoten. */
export function sourceRefOf(node: CanvasNode): SourceRef | undefined {
  const read = v.safeParse(extension, node['minimap'])
  if (!read.success) return undefined
  const found = read.output.ref
  if (found.kind === 'ticket') return node.type === 'file' && node.file ? { kind: 'ticket' } : undefined
  return node.type === 'text' ? { kind: 'session', id: found.id } : undefined
}

/** Das Feld `minimap` eines neuen Ticketknotens: nur die Art, der Pfad steht schon in `file`. Je Knoten neu. */
export const ticketExtension = (): { ref: { kind: 'ticket' } } => ({ ref: { kind: 'ticket' } })

/** Ob der Text eines Knotens bearbeitbar ist: Bei einer Sessionkarte ist er nur der Platzhalter ohne App. */
export const hasEditableText = (node: CanvasNode): boolean => node.type === 'text' && !sourceRefOf(node)
