/**
 * Textform (Zeilenenden und BOM) und Kennzeichen (Hash) einer Datei, an einer
 * Stelle (technik/77). Die App kennt drei Regeln für die Textform; sie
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

/** CRLF und einzelnes CR werden LF. */
export const toLf = (text: string): string => text.replace(/\r\n?/g, '\n')

/** Das erste Zeilenende im Text; ohne eines LF. */
function firstLineEnding(text: string): LineEnding {
  const found = /\r\n|\n|\r/.exec(text)
  return (found?.[0] as LineEnding | undefined) ?? '\n'
}

/** CRLF, wenn der Text irgendwo eines hat, sonst LF. */
const crlfIfAny = (text: string): '\n' | '\r\n' => (text.includes('\r\n') ? '\r\n' : '\n')

/** Der Editor: Sein Text hat LF (ein CR macht er zu LF); in der Datei gilt ihr erstes Zeilenende und ihr BOM. */
export const editorShape: ShapeRule = {
  shapeOf: (text) => ({ bom: hasBom(text), eol: firstLineEnding(text) }),
  reshape: (text, { bom, eol }) => (bom ? BOM : '') + toLf(text).replaceAll('\n', eol)
}

/** Tickets und Features: bearbeitet wird der Text mit LF ohne BOM, zurück geht er in der Form der Datei. */
export const markdownShape: ShapeRule = {
  shapeOf: (text) => ({ bom: hasBom(text), eol: crlfIfAny(text) }),
  reshape: (text, { bom, eol }) => (bom ? BOM : '') + (eol === '\r\n' ? text.replace(/\n/g, '\r\n') : text)
}

/** Die Einrichtung: nur CRLF und LF, ohne BOM. */
export const setupShape: ShapeRule = {
  shapeOf: (text) => ({ bom: false, eol: crlfIfAny(text) }),
  reshape: (text, { eol }) => text.replace(/\r\n/g, '\n').replace(/\n/g, eol)
}

/**
 * SHA-1 über die ersten `PREVIEW_TEXT_BYTES` Bytes einer Datei, hex: das
 * Kennzeichen, mit dem Vorschau und Editor einen Stand vergleichen.
 */
export type Sha1OfBytes = (bytes: Uint8Array) => string

/**
 * SHA-256 eines Textes in UTF-8, hex: das Kennzeichen eines gelesenen Stands,
 * mit dem Workflow, Canvas und Einrichtung vor dem Schreiben vergleichen.
 */
export type Sha256OfText = (text: string) => string

/** Das Kennzeichen in `setup.json`: `sha256:` und SHA-256 des Textes. */
export const setupHash = (sha256: Sha256OfText): ((text: string) => string) => (text) => `sha256:${sha256(text)}`
