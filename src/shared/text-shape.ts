/**
 * Textform (Zeilenenden und BOM) und Kennzeichen (Hash) einer Datei, an einer
 * Stelle (architecture/43). Die App kennt drei Regeln für die Textform; sie
 * widersprechen sich in Einzelheiten und bleiben darum als benannte Varianten
 * nebeneinander, mit unverändertem Verhalten:
 *
 * - `editorShape` (Editor der Vorschau, `explorer/save`): Das erste
 *   Zeilenende zählt, auch ein einzelnes CR; ein BOM bleibt.
 * - `markdownShape` (Tickets und Features, `workflow/markdown`): Irgendein
 *   CRLF heißt CRLF; ein BOM bleibt.
 * - `setupShape` (Einrichtung, `setup/plan`): Irgendein CRLF heißt CRLF; nur
 *   CRLF wird umgesetzt, ein einzelnes CR bleibt; kein BOM (das Lesen der
 *   Benutzervorlagen entfernt es mit `stripBom`).
 *
 * Die Kennzeichen rechnet der Hauptprozess (Node-Kern); hier stehen ihre Namen
 * und das Format für `setup.json`.
 */

const BOM = '\uFEFF'

export type LineEnding = '\n' | '\r\n' | '\r'

/** Was eine Datei an Zeilenende und Marke am Anfang hat. */
interface TextShape {
  bom: boolean
  eol: LineEnding
}

/** Eine Regel: welche Form ein Text hat, und wie ein Text diese Form bekommt. */
interface ShapeRule {
  shapeOf(text: string): TextShape
  reshape(text: string, shape: TextShape): string
}

const hasBom = (text: string): boolean => text.startsWith(BOM)

export const stripBom = (text: string): string => text.replace(/^\uFEFF/, '')

/**
 * Text in UTF-8 ohne Nullbyte, sonst `undefined`. Eine Marke am Anfang bleibt
 * Teil des Textes, damit Schreiben sie nicht verliert. `partial`: die Bytes
 * sind nur der Anfang einer Datei, ein halbes Zeichen am Ende fällt weg.
 */
export function decodeText(bytes: Uint8Array, partial = false): string | undefined {
  if (bytes.includes(0)) return undefined
  try {
    return new TextDecoder('utf-8', { fatal: true, ignoreBOM: true }).decode(bytes, { stream: partial })
  } catch {
    return undefined
  }
}

/** CRLF und einzelnes CR werden LF. */
export const toLf = (text: string): string => text.replace(/\r\n?/g, '\n')

/** Das erste Zeilenende im Text; ohne eines LF. */
function firstLineEnding(text: string): LineEnding {
  const found = /\r\n|\n|\r/.exec(text)
  return (found?.[0] as LineEnding | undefined) ?? '\n'
}

/** CRLF, wenn der Text irgendwo eines hat, sonst LF. */
export const crlfIfAny = (text: string): '\n' | '\r\n' => (text.includes('\r\n') ? '\r\n' : '\n')

/** Der Text (mit LF) mit dem Zeilenende `eol`; nur CRLF wird umgesetzt. */
export const withEol = (text: string, eol: LineEnding): string => (eol === '\r\n' ? text.replace(/\n/g, '\r\n') : text)

/** Der Editor: Sein Text hat LF (ein CR macht er zu LF); in der Datei gilt ihr erstes Zeilenende und ihr BOM. */
export const editorShape: ShapeRule = {
  shapeOf: (text) => ({ bom: hasBom(text), eol: firstLineEnding(text) }),
  reshape: (text, { bom, eol }) => (bom ? BOM : '') + toLf(text).replaceAll('\n', eol)
}

/**
 * Der Text des Editors in der Form der Datei: Sein Text hat immer LF, in der
 * Datei gilt, was sie bisher hatte, Zeilenende und BOM (`editorShape`).
 * `current` sind ihre Bytes; ohne sie (eine neue Datei) LF ohne BOM. In die
 * Datei gehen die Bytes des Ergebnisses in UTF-8 (`writeText`).
 */
export function encodeLike(text: string, current: Uint8Array | undefined, keepLineEndings = false): string {
  const original = current ? new TextDecoder('utf-8', { ignoreBOM: true }).decode(current) : ''
  const shape = editorShape.shapeOf(original)
  // Beim Abhaken und Rückgängigmachen bleiben auch gemischte Zeilenenden erhalten.
  // Ändert sich die Zeilenzahl, gilt wie bisher das erste Zeilenende für den ganzen Text.
  if (keepLineEndings && original.includes('\r')) {
    const endings = original.match(/\r\n?|\n/g) ?? []
    let index = 0
    const body = toLf(text).replace(/\n/g, () => endings[index++] ?? shape.eol)
    if (index === endings.length) return (shape.bom ? BOM : '') + body
  }
  return editorShape.reshape(text, shape)
}

/** Tickets und Features: bearbeitet wird der Text mit LF ohne BOM, zurück geht er in der Form der Datei. */
export const markdownShape: ShapeRule = {
  shapeOf: (text) => ({ bom: hasBom(text), eol: crlfIfAny(text) }),
  reshape: (text, { bom, eol }) => (bom ? BOM : '') + withEol(text, eol)
}

/** Die Einrichtung: nur CRLF und LF, ohne BOM. */
export const setupShape: ShapeRule = {
  shapeOf: (text) => ({ bom: false, eol: crlfIfAny(text) }),
  reshape: (text, { eol }) => text.replace(/\r\n/g, '\n').replace(/\n/g, eol)
}

/**
 * SHA-1 über die gelesenen Bytes einer Datei (höchstens
 * `PREVIEW_TEXT_BYTES` und eins), hex: das Kennzeichen, mit dem Vorschau und
 * Editor einen Stand vergleichen. Bedingung fürs Schreiben ist es nicht: Das
 * Speichern prüft die ganze Datei mit SHA-256 (`writeTextAt`).
 */
export type Sha1OfBytes = (bytes: Uint8Array) => string

/**
 * SHA-256 eines Textes in UTF-8, hex: das Kennzeichen in `setup.json`
 * (`setupHash`) und heute die `version` des Node-Adapters zum Datei-Port.
 * Workflow, Canvas und Einrichtung vergleichen nur diese `version` (architecture/52).
 */
export type Sha256OfText = (text: string) => string

/** Das Kennzeichen in `setup.json`: `sha256:` und SHA-256 des Textes. */
export const setupHash =
  (sha256: Sha256OfText): ((text: string) => string) =>
  (text) =>
    `sha256:${sha256(text)}`
