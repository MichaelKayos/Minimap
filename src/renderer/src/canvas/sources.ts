/** Welche Texte die Canvas als Markdown rendern lässt und welche Farben ihre Kanten brauchen; rein, ohne Oberfläche. */
import type { CanvasDoc } from '../../../shared/canvas/model'
import type { CanvasFilePreview } from '../../../shared/contract/canvas'
import { presetColor, type CanvasTheme } from './colors'
import { isMarkdownPath } from './node-view'

/**
 * Textknoten (`n:<id>`) und Markdown-Dateien (`f:<pfad>`) mit ihrem Quelltext. Was in eingeklappten
 * Gruppen steckt (`hidden`), ist nicht zu sehen und wird nicht gesetzt.
 */
export function markdownSources(
  doc: CanvasDoc | undefined,
  hidden: ReadonlySet<string>,
  files: Record<string, CanvasFilePreview | undefined>
): [string, string][] {
  const entries = new Map<string, string>()
  for (const n of doc?.nodes ?? []) {
    if (hidden.has(n.id)) continue
    if (n.type === 'text') entries.set(`n:${n.id}`, n.text ?? '')
    else if (n.type === 'file' && n.file && isMarkdownPath(n.file)) {
      const preview = files[n.file]?.preview
      if (preview?.kind === 'text') entries.set(`f:${n.file}`, preview.text)
    }
  }
  return [...entries]
}

/** Die Farben der Kanten, jede einmal; `undefined` ist die Standardfarbe. */
export function markerColors(doc: CanvasDoc | undefined, theme: CanvasTheme): (string | undefined)[] {
  const colors = new Set<string | undefined>()
  for (const edge of doc?.edges ?? []) colors.add(presetColor(edge.color, theme))
  return [...colors]
}
