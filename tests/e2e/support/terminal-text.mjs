// Terminal lesen und schreiben, für Journeys mehrerer Jobs (testing/55): Ausgabe am Eingang des
// Renderers, wie von der PTY, damit die Folge auf jeder Plattform dieselbe ist (terminal/69); Puffer als
// Text; Scrollstand; Auswahl; Lage eines Textes. Jede Hilfe nimmt den Selektor des Elements, an dem
// `minimapTerminal` hängt; die Funktionen in `inPage` laufen in der Seite und sehen nur ihr Argument.
import { expect, inPage } from './harness.mjs'

/** Schreibt Ausgabe in das Terminal unter `selector`, Stück für Stück. */
export const writeTerminal = (selector, chunks) =>
  inPage(
    async ({ selector, chunks }) => {
      const terminal = document.querySelector(selector)?.minimapTerminal
      if (!terminal) throw new Error('Das Terminal fehlt.')
      for (const chunk of chunks) await new Promise((done) => terminal.write(chunk, done))
    },
    { selector, chunks }
  )

/**
 * Der Puffer des ersten Terminals, das einer der `selectors` findet, umbrochene Zeilen wieder als eine;
 * ohne Terminal ''.
 */
export const joinedBuffer = (...selectors) =>
  inPage((selectors) => {
    const element = selectors.map((selector) => document.querySelector(selector)).find(Boolean)
    const buffer = element?.minimapTerminal?.buffer.active
    if (!buffer) return ''
    let text = ''
    for (let row = 0; row < buffer.length; row += 1) {
      const line = buffer.getLine(row)
      text += `${line?.isWrapped ? '' : '\n'}${line?.translateToString(true) ?? ''}`
    }
    return text
  }, selectors)

/** Wo die Zeile `anchor` relativ zum sichtbaren Ausschnitt steht; mit `seek` scrollt es vorher zu ihr. */
export const anchorState = (selector, anchor, seek = false) =>
  inPage(
    ({ selector, anchor, seek }) => {
      const terminal = document.querySelector(selector)?.minimapTerminal
      const buffer = terminal?.buffer.active
      if (!buffer) return null
      let anchorRow = 0
      while (anchorRow < buffer.length && buffer.getLine(anchorRow)?.translateToString(true) !== anchor) anchorRow += 1
      if (seek && anchorRow < buffer.length) terminal.scrollToLine(anchorRow)
      return {
        cols: terminal.cols,
        top: buffer.getLine(buffer.viewportY)?.translateToString(true),
        scrolledBack: buffer.viewportY > 0 && buffer.viewportY < buffer.baseY,
        anchorOffset: anchorRow < buffer.length ? anchorRow - buffer.viewportY : null
      }
    },
    { selector, anchor, seek }
  )

/** Wählt die Zeile im sichtbaren Ausschnitt, die mit `prefix` beginnt, über alle ihre umgebrochenen Zeilen. */
export const selectWrappedLine = (selector, prefix) =>
  inPage(
    ({ selector, prefix }) => {
      const terminal = document.querySelector(selector)?.minimapTerminal
      const buffer = terminal?.buffer.active
      for (let row = buffer?.viewportY ?? 0; buffer && row < buffer.viewportY + terminal.rows; row += 1) {
        if (!buffer.getLine(row)?.translateToString(true).startsWith(prefix)) continue
        let last = row
        while (buffer.getLine(last + 1)?.isWrapped) last += 1
        terminal.focus()
        terminal.selectLines(row, last)
        return { rows: last - row + 1, selection: terminal.getSelection().trimEnd() }
      }
      return null
    },
    { selector, prefix }
  )

/** Die Mitte von `text` im sichtbaren Ausschnitt des Terminals unter `selector`, in Koordinaten des Fensters. */
export const textCenter = (selector, text) =>
  inPage(
    ({ selector, wanted }) => {
      // Der Terminalpuffer bleibt auch beim Neuzeichnen die Quelle für die Zeilen.
      const element = document.querySelector(selector)
      const terminal = element?.minimapTerminal
      const cell = terminal?._core?._renderService?.dimensions?.css?.cell
      const screen = element?.querySelector('.xterm-screen')?.getBoundingClientRect()
      if (!terminal || !cell || !screen) return undefined
      const buffer = terminal.buffer.active
      for (let row = 0; row < terminal.rows; row += 1) {
        const at = (buffer.getLine(buffer.viewportY + row)?.translateToString(true) ?? '').indexOf(wanted)
        if (at < 0) continue
        return {
          x: Math.round(screen.x + (at + wanted.length / 2) * cell.width),
          y: Math.round(screen.y + (row + 0.5) * cell.height)
        }
      }
      return undefined
    },
    { selector, wanted: text }
  )

/**
 * Wartet, bis das Terminal unter `selector` seine Größe nicht mehr ändert. Unter Linux passte es sich nach dem
 * Wechsel der Fensterbreite erst später an; der neue Umbruch verschob dann den Ausschnitt nach einem Sprung.
 */
export async function settledTerminal(selector) {
  let last
  await expect
    .poll(
      async () => {
        const size = await inPage((selector) => {
          const terminal = document.querySelector(selector)?.minimapTerminal
          return terminal ? `${terminal.cols}×${terminal.rows}` : null
        }, selector)
        const stable = size !== null && size === last
        last = size
        return stable
      },
      { intervals: [300] }
    )
    .toBe(true)
}
