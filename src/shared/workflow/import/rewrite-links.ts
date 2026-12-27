/**
 * Verweise im Import (Spec anforderungen-importieren, Offene Fragen; Ticket 63):
 * Wikilinks im Text, die auf einen anderen importierten Eintrag zeigen, werden
 * zu relativen Markdown-Links auf dessen neue Datei. Rein: Die Ziele stehen
 * fertig in `LinkTargets` (Namensschlüssel `nameKey` auf Ordner und Datei).
 * Unverändert bleiben Wikilinks ohne Ziel, Bilder und Anhänge (`![[…]]`), Code
 * (Fenced Blocks und Inline-Code) und der Abschnitt „Herkunft“.
 */
import { linkTarget, nameKey } from './links'

/** Die neue Datei eines Eintrags: `file` relativ zum Ordner des Features (`spec.md`, `issues/NN-slug.md`). */
export interface LinkTarget {
  title: string
  folder: string
  file: string
}

export type LinkTargets = ReadonlyMap<string, LinkTarget>

/** Die Datei, in der ein Text steht: im Ordner eines Features, ein Ticket in dessen `issues/`. */
export interface LinkOrigin {
  folder: string
  ticket: boolean
}

const FENCE = /^[ \t]*(?:```|~~~)/
const HEADING = /^(#{1,6})[ \t]+(.*?)[ \t]*#*[ \t]*$/
const ORIGIN = /^(?:Herkunft|Origin)$/i
/** Ein Wikilink, nicht als Bild (`!`); Inline-Code wird vorher herausgeschnitten. */
const WIKILINK = /(?<!!)\[\[([^[\]\n]*)\]\]/g
const INLINE_CODE = /(`+)(?:(?!\1)[\s\S])*?\1(?!`)/g

/** Der Pfad von der Datei `from` zur Datei des Ziels, relativ, mit `/`. */
export function relativeLink(from: LinkOrigin, target: LinkTarget): string {
  const here = from.ticket ? [from.folder, 'issues'] : [from.folder]
  const there = [target.folder, ...target.file.split('/')]
  let common = 0
  while (common < here.length && common < there.length - 1 && here[common] === there[common]) common++
  return [...Array<string>(here.length - common).fill('..'), ...there.slice(common)]
    .map((part) => (part === '..' ? part : encodeURIComponent(part)))
    .join('/')
}

/** Der Linktext: Text nach `|`, sonst der Titel des Ziels; Klammern maskiert. */
function linkText(inner: string, target: LinkTarget): string {
  const bar = inner.indexOf('|')
  const shown = bar < 0 ? '' : inner.slice(bar + 1).trim()
  return (shown || target.title).replace(/[[\]]/g, '\\$&')
}

function rewriteText(text: string, from: LinkOrigin, targets: LinkTargets): string {
  return text.replace(WIKILINK, (whole, inner: string) => {
    const name = linkTarget(whole)
    const target = name === undefined ? undefined : targets.get(nameKey(name))
    return target ? `[${linkText(inner, target)}](${relativeLink(from, target)})` : whole
  })
}

/** Eine Zeile ohne ihren Inline-Code umschrieben. */
function rewriteLine(line: string, from: LinkOrigin, targets: LinkTargets): string {
  let out = ''
  let last = 0
  for (const code of line.matchAll(INLINE_CODE)) {
    out += rewriteText(line.slice(last, code.index), from, targets) + code[0]
    last = code.index + code[0].length
  }
  return out + rewriteText(line.slice(last), from, targets)
}

/** Die Ebene des Abschnitts „Herkunft“ nach dieser Zeile: 0 außerhalb, sonst die Ebene seiner Überschrift. */
function originAfter(line: string, origin: number): number {
  const heading = HEADING.exec(line)
  if (!heading) return origin
  const level = heading[1]?.length ?? 0
  const open = origin && level > origin ? origin : 0
  return open || (ORIGIN.test(heading[2] ?? '') ? level : 0)
}

/** Der Text einer Datei mit umgeschriebenen Verweisen; ohne Ziele (`targets` leer) unverändert. */
export function rewriteLinks(body: string, from: LinkOrigin, targets: LinkTargets | undefined): string {
  if (!targets?.size || !body.includes('[[')) return body
  let fenced = false
  /** Ebene der Überschrift „Herkunft“, solange ihr Abschnitt läuft, sonst 0. */
  let origin = 0
  return body
    .split('\n')
    .map((line) => {
      if (FENCE.test(line)) fenced = !fenced
      if (fenced || FENCE.test(line)) return line
      origin = originAfter(line, origin)
      return origin || HEADING.test(line) ? line : rewriteLine(line, from, targets)
    })
    .join('\n')
}
