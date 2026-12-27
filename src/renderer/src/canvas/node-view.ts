/** Was ein Canvas-Knoten aus seinen Daten für die Anzeige entscheidet; rein, ohne Oberfläche. */
import type { FilePreview } from '../../../shared/explorer'
import { PREVIEW_IMAGE_BYTES } from '../../../shared/explorer'
import { visibleName } from '../terminal/mention'

const MEGABYTES = `${PREVIEW_IMAGE_BYTES / (1024 * 1024)} MB`

/** Markdown-Dateien zeigt der Knoten gerendert, alles andere als Text oder Karte. */
export function isMarkdownPath(path: string | undefined): boolean {
  return /\.(md|markdown)$/i.test(path ?? '')
}

/**
 * Linie und Füllung eines Knotens (`--node-line`, `--node-fill`); Gruppen sind blasser als andere Knoten,
 * Haftnotizen (whiteboard-canvas/03) kräftiger gefüllt.
 */
export function nodeColors(
  tone: string | undefined,
  isGroup: boolean,
  sticky = false
): { '--node-line': string; '--node-fill': string } {
  if (sticky && tone) return { '--node-line': tone, '--node-fill': `color-mix(in srgb, ${tone} 34%, var(--surface))` }
  const fill = isGroup
    ? tone
      ? `color-mix(in srgb, ${tone} 9%, transparent)`
      : 'color-mix(in srgb, var(--text) 3%, transparent)'
    : tone
      ? `color-mix(in srgb, ${tone} 14%, var(--surface))`
      : 'var(--surface)'
  return { '--node-line': tone ?? 'var(--line-strong)', '--node-fill': fill }
}

/** Der Dateiname eines Pfads für die Anzeige; Zeichen, die nicht stehen dürfen, werden zu „�“. */
export function fileDisplayName(path: string | undefined): string {
  const value = path ?? ''
  return visibleName(value.slice(value.lastIndexOf('/') + 1))
}

/** Die Texte, aus denen ein Knoten den Grund für eine Karte wählt. */
export interface CardTexts {
  preview: {
    missing: string
    outside: string
    unreadable: string
    imageTooLarge(megabytes: string): string
  }
  canvas: { noPreview: string; imageBroken: string }
}

/** Warum es im Dateiknoten keinen Inhalt gibt, sonst `undefined`; dann steht eine Karte da. */
export function cardReason(
  preview: FilePreview | undefined,
  options: { markdown: boolean; imageBroken: boolean },
  texts: CardTexts
): string | undefined {
  if (!preview) return undefined
  if (preview.kind === 'unavailable') {
    return { missing: texts.preview.missing, outside: texts.preview.outside, unreadable: texts.preview.unreadable }[
      preview.reason
    ]
  }
  if (preview.kind === 'none') return preview.tooLarge ? texts.preview.imageTooLarge(MEGABYTES) : texts.canvas.noPreview
  if (preview.kind === 'text' && !options.markdown) return texts.canvas.noPreview
  if (options.imageBroken) return texts.canvas.imageBroken
  return undefined
}

/** `#Überschrift` im Knoten: die Überschrift in Kleinbuchstaben. `#^block`, leer und alles ohne `#` zeigt die ganze Datei. */
export function headingTarget(subpath: string | undefined): string | undefined {
  if (!subpath) return undefined
  const target = subpath
    .slice(subpath.lastIndexOf('#') + 1)
    .trim()
    .toLowerCase()
  return !target || target.startsWith('^') ? undefined : target
}

/** Der Host einer Adresse; leer, wenn es keine ist. */
export function linkHost(url: string | undefined): string {
  try {
    return new URL(url ?? '').host
  } catch {
    return ''
  }
}

/** Das Hintergrundbild einer Gruppe: `repeat` kachelt, `ratio` passt ein, sonst füllt es. */
export function groupBackgroundStyle(url: string | undefined, how: string | undefined): Record<string, string> {
  const base = { backgroundImage: `url("${url}")`, backgroundPosition: 'center' }
  if (how === 'repeat') return { ...base, backgroundRepeat: 'repeat' }
  return { ...base, backgroundRepeat: 'no-repeat', backgroundSize: how === 'ratio' ? 'contain' : 'cover' }
}
