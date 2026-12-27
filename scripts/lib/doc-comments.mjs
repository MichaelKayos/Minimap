// Lesen der Kommentare im Quelltext, rein und ohne TypeDoc: gemeinsam für die Code-Dokumentation
// (scripts/code-doku/plugin.mjs) und die Suche darin (scripts/code-doku/suche.mjs).

const COMMENT = /^\/\*\*[\s\S]*?\*\//

/** Was vor der ersten Zeile Code stehen darf: BOM, Leerzeilen und `//`-Zeilen. */
const PREAMBLE = /^\uFEFF?(?:\s*\/\/[^\n]*\n)*\s*/

/** Womit der Rest beginnt, wenn der Kommentar davor der Datei gilt und nicht der nächsten Deklaration. */
const NOT_A_DECLARATION = /^(?:\/\*\*|import\b|export\s+(?:type\s+)?[{*]|$)/

/**
 * Der Kopfkommentar einer Datei: der erste Doc-Kommentar, wenn er nicht direkt an einer Deklaration steht. Er gilt der
 * Datei, wenn eine Leerzeile, ein Import, eine Weitergabe (`export { … } from`) oder ein weiterer Doc-Kommentar folgt.
 */
export function fileHeader(text) {
  const start = (PREAMBLE.exec(text)?.[0] ?? '').length
  const comment = COMMENT.exec(text.slice(start))?.[0]
  if (!comment) return undefined
  const rest = text.slice(start + comment.length)
  const blankLine = /^[ \t]*\r?\n[ \t]*\r?\n/.test(rest)
  return blankLine || NOT_A_DECLARATION.test(rest.trimStart()) ? comment : undefined
}

/** Der Inhalt des `<script>` einer Komponente (der mit `setup` zuerst) und die Zeile, in der er beginnt. */
export function vueScript(text) {
  const blocks = [...text.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/g)]
  const block = blocks.find(([, attributes]) => /\bsetup\b/.test(attributes)) ?? blocks[0]
  if (!block) return undefined
  const offset = block.index + block[0].indexOf('>') + 1
  return { code: block[2], line: text.slice(0, offset).split('\n').length }
}

/** Der Text eines Doc-Kommentars ohne `/**`, `*` und Einrückung. */
export function commentText(comment) {
  return comment
    .replace(/^\/\*\*[ \t]?/, '')
    .replace(/\s*\*\/$/, '')
    .split(/\r?\n/)
    .map((line) => line.replace(/^\s*\*? ?/, ''))
    .join('\n')
    .trim()
}

/** Der erste Satz eines Textes in einer Zeile, für Übersichten. Ein Punkt in `Code`, „z. B.“ oder „1.“ endet ihn nicht. */
export function firstSentence(text) {
  const paragraph = text
    .split(/\n\s*\n|\n(?=\s*[-*] )/)[0]
    .replace(/\s+/g, ' ')
    .trim()
  const masked = paragraph.replace(/`[^`]*`/g, (code) => '`'.repeat(code.length))
  const end = /(?<![\s(.][A-Za-z]|\d|\b(?:bzw|usw|ca|vgl|evtl|Nr))[.!?](?=\s+[\p{Lu}„`(])/u.exec(masked)
  return end ? paragraph.slice(0, end.index + 1) : paragraph
}

const DOCUMENT = /\b(?:docs\/[\w./-]+\.md|[A-Z][A-Z_]+\.md)\b|\bADR (\d{4})\b/g

/** Zerlegt Fließtext an Verweisen auf Dokumente (`docs/….md`, `GLOSSARY.md`, `ADR 0024`). */
export function splitDocumentReferences(text) {
  const pieces = []
  let last = 0
  for (const match of text.matchAll(DOCUMENT)) {
    if (match.index > last) pieces.push({ text: text.slice(last, match.index) })
    pieces.push({ text: match[0], ...(match[1] ? { adr: match[1] } : { document: match[0] }) })
    last = match.index + match[0].length
  }
  if (last < text.length) pieces.push({ text: text.slice(last) })
  return pieces
}
