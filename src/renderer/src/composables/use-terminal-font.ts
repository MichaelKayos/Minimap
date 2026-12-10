import { ref } from 'vue'
import type { TerminalDrawing } from '../terminal/terminal-look'
import { reportError } from '../errors/report-error'

let loading: Promise<void> | undefined

/** Die Schrift der Terminals ist geladen, oder es gibt keine eigene: Schrittliste und Terminals zeichnen. */
export const terminalFontReady = ref(false)

/**
 * Lädt die mitgelieferte Schrift der Terminals einmal, beim Start der
 * Oberfläche (`main.ts`). xterm.js misst die Zeichenbreite beim Öffnen: Vorher
 * muss sie da sein, sonst stimmt die Spaltenzahl nicht. Die Datei ist eine
 * variable Schrift: Mit allen Stärken ist Fett echtes Fett, nicht nachgemalt
 * (T12). Scheitert das Laden, gilt die Schriftfolge.
 */
export function loadTerminalFont(font: TerminalDrawing['font']): Promise<void> {
  if (!font) {
    terminalFontReady.value = true
    return Promise.resolve()
  }
  loading ??= new FontFace(font.family, `url("${font.source}")`, { weight: '200 700' })
    .load()
    .then((face) => {
      document.fonts.add(face)
    })
    .catch((error: unknown) => reportError('Schrift der Terminals laden', error))
    .finally(() => {
      terminalFontReady.value = true
    })
  return loading
}
