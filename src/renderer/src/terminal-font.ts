import type { TerminalDrawing } from './terminal-look'

let loading: Promise<void> | undefined

/**
 * Lädt die mitgelieferte Schrift der Terminals einmal. xterm.js misst die
 * Zeichenbreite beim Öffnen: Vorher muss sie da sein, sonst stimmt die
 * Spaltenzahl nicht. Scheitert das Laden, gilt die Schriftfolge.
 */
export function loadTerminalFont(font: TerminalDrawing['font']): Promise<void> {
  if (!font) return Promise.resolve()
  loading ??= new FontFace(font.family, `url("${font.source}")`)
    .load()
    .then((face) => {
      document.fonts.add(face)
    })
    .catch((error: unknown) => console.error('Schrift der Terminals nicht geladen:', error))
  return loading
}
