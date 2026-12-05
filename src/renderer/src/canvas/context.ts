/** Was die Knoten und Kanten einer Canvas-Ansicht von ihr brauchen; über `provide`/`inject`. */
import { inject, type InjectionKey } from 'vue'
import type { FilePreview } from '../../../shared/explorer'
import type { CanvasTheme } from './colors'
import type { TextEdit } from './text-edit'

export interface CanvasContext {
  theme: CanvasTheme
  /** Macht Marker-Kennungen je Ansicht eindeutig; zwei Hälften teilen sich ein Dokument. */
  uid: string
  /** Das gerenderte HTML eines Textknotens (`n:<id>`) oder einer Markdown-Datei (`f:<pfad>`). */
  html(key: string): string | undefined
  file(path: string): FilePreview | undefined
  /** Das Ziel eines Dateiknotens relativ zur Umgebung, sobald es gemeldet ist. */
  resolved(path: string): string | undefined
  /** Blob-Adresse eines Bildes aus `file`. */
  image(path: string): string | undefined
  /** Öffnet die Datei (wie im Datei-Baum); `resolved` ist der Pfad aus `resolved()`. */
  openFile(resolved: string): void
  /** Lässt sich die Canvas ändern? Sonst zeigen die Knoten keine Griffe. */
  editable(): boolean
  /** Das offene Textfeld (höchstens eins je Ansicht). */
  edit: TextEdit
  /** Ein Knoten wird in der Größe geändert: bis `resizeEnd` kommen Änderungen von außen an ihm nicht an. */
  resizeStart(id: string): void
  resizeEnd(id: string, box: { x: number; y: number; width: number; height: number }): void
}

export const canvasContextKey: InjectionKey<CanvasContext> = Symbol('canvas')

export function useCanvasContext(): CanvasContext {
  const context = inject(canvasContextKey)
  if (!context) throw new Error('Keine Canvas-Ansicht')
  return context
}

/** Teil der Marker-Kennung, der die Farbe benennt; ohne Farbe `default`. */
export function colorKey(color: string | undefined): string {
  return color ? color.replace(/[^0-9a-z]/gi, '') : 'default'
}

export function markerId(uid: string, arrow: string, color: string | undefined): string {
  return `${uid}-${arrow}-${colorKey(color)}`
}
