import type { OutputOf } from '../../../shared/contract/define'
import type { clipboard } from '../../../shared/contract/clipboard'

/**
 * Kopierte Dateien als Text fürs Terminal, wie beim Ziehen in ein Terminal:
 * Pfade mit Leerzeichen in Anführungszeichen, dahinter ein Leerzeichen.
 */
export function pathsAsText(paths: readonly string[]): string {
  return paths.map((path) => (/\s/.test(path) ? `"${path}"` : path)).join(' ') + ' '
}

/** Was Strg+V im Terminal tut: Text einfügen, das Bild an Claude Code überlassen oder nichts Passendes melden. */
type PasteStep = { kind: 'insert'; text: string } | { kind: 'image'; data: string } | { kind: 'notice' }

/**
 * Aus dem Inhalt der Zwischenablage der Schritt. Nur ein Bild: Claude Code liest es selbst aus der
 * Zwischenablage; `pasteImage` sind die Tasten dafür; ohne sie, dann bleibt nur der Hinweis.
 */
export function pasteStepOf(content: OutputOf<typeof clipboard.readPaste>, pasteImage: string | undefined): PasteStep {
  if (content.kind === 'text') return { kind: 'insert', text: content.text }
  if (content.kind === 'image' && pasteImage !== undefined) return { kind: 'image', data: pasteImage }
  if (content.kind === 'files') return { kind: 'insert', text: pathsAsText(content.paths) }
  return { kind: 'notice' }
}

/**
 * Der Text, den ein Ablegen im Terminal einfügt. Ein Zug aus dem Baum dieses Fensters bringt seine
 * Erwähnung mit (das Leerzeichen dahinter trennt, was folgt); sonst gelten Dateien von außen, soweit es
 * Tasten gibt. `undefined`: nichts einzufügen.
 */
export function droppedInput(
  mention: string | undefined,
  pathsText: ((paths: string[]) => string) | undefined,
  paths: (() => string[]) | undefined
): string | undefined {
  if (mention !== undefined) return `${mention} `
  if (!pathsText || !paths) return undefined
  return pathsText(paths()) || undefined
}
