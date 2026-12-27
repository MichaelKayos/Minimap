/** Was die Knoten und Kanten einer Canvas-Ansicht von ihr brauchen; über `provide`/`inject`. */
import { computed, inject, provide, type InjectionKey } from 'vue'
import type { FilePreview } from '../../../shared/explorer'
import { openBanner as bannerOfOpen } from '../canvas/notice'
import { useExternalOpen } from './use-external-open'
import { useMessages } from './use-i18n'
import type { TextEdit } from './use-text-edit'

export interface CanvasContext {
  /** Wie `CanvasTheme` in `canvas/colors.ts`; Composables kennen den Ordner `canvas/` nicht. */
  theme: 'light' | 'dark'
  /** Macht Marker-Kennungen je Ansicht eindeutig; zwei Hälften teilen sich ein Dokument. */
  uid: string
  /** Das gerenderte HTML eines Textknotens (`n:<id>`) oder einer Markdown-Datei (`f:<pfad>`). */
  html(key: string): string | undefined
  file(path: string): FilePreview | undefined
  /** Das Ziel eines Dateiknotens relativ zur Umgebung, sobald es gemeldet ist. */
  resolved(path: string): string | undefined
  /** Die Dateien des Projekts, sobald eine Karte sie braucht und die Liste vollständig ist (`use-canvas-project-files.ts`). */
  projectFiles(): readonly string[] | undefined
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

/**
 * Gibt den Knoten der Ansicht ihren Kontext (infrastructure/27). Eine Datei öffnet im Standardprogramm;
 * `openBanner` ist der Hinweis über der Fläche, solange sie aufgeht oder wenn es nicht ging.
 */
export function provideCanvasContext(context: Omit<CanvasContext, 'openFile'>) {
  const t = useMessages()
  const externalOpen = useExternalOpen()
  provide(canvasContextKey, { ...context, openFile: (path) => void externalOpen.open(path) })
  const openBanner = computed(() =>
    bannerOfOpen(externalOpen.opening.value, externalOpen.failure.value, t.value.files.preview)
  )
  return { openBanner }
}

export function useCanvasContext(): CanvasContext {
  const context = inject(canvasContextKey)
  if (!context) throw new Error('Keine Canvas-Ansicht')
  return context
}
