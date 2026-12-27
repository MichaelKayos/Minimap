/**
 * HTML eines Felds in Text und Tags zerlegt (azure-devops/03). Kein Browser und keine Prüfung: Was kein vollständiges Tag
 * ist, bleibt Text. Jede Stelle wird einmal gelesen, auch bei absichtlich kaputtem HTML.
 */

export type HtmlToken = { text: string } | { open: string; source: string } | { close: string }

/** Zeigt ein Browser nicht an, also steht es auch nicht in der Datei. */
const HIDDEN = /^(?:script|style|head|title|template)$/

const ENTITIES: Readonly<Record<string, string>> = {
  amp: '&',
  lt: '<',
  gt: '>',
  quot: '"',
  apos: "'",
  nbsp: ' ',
  auml: 'ä',
  ouml: 'ö',
  uuml: 'ü',
  Auml: 'Ä',
  Ouml: 'Ö',
  Uuml: 'Ü',
  szlig: 'ß',
  euro: '€',
  sect: '§',
  deg: '°',
  copy: '©',
  reg: '®',
  middot: '·',
  bull: '•',
  hellip: '…',
  ndash: '–',
  mdash: '—',
  lsquo: '‘',
  rsquo: '’',
  sbquo: '‚',
  ldquo: '“',
  rdquo: '”',
  bdquo: '„',
  laquo: '«',
  raquo: '»',
  times: '×',
  rarr: '→',
  larr: '←'
}

function character(code: number): string {
  return code > 0 && code <= 0x10ffff ? String.fromCodePoint(code) : '\uFFFD'
}

/** Bekannte Zeichenverweise; ein unbekannter bleibt stehen. */
const decoded = (text: string): string =>
  text.replace(
    /&(?:#x([0-9a-f]{1,6})|#(\d{1,7})|([a-z]{2,8}));/gi,
    (whole, hex?: string, decimal?: string, name?: string) => {
      if (hex) return character(Number.parseInt(hex, 16))
      if (decimal) return character(Number(decimal))
      return name && Object.hasOwn(ENTITIES, name) ? (ENTITIES[name] ?? whole) : whole
    }
  )

/** Der Wert eines Attributs aus dem Text des Tags. */
export function attribute(source: string, wanted: string): string | undefined {
  const pairs = source.matchAll(/([^\s"'<>/=]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'<>]+)))?/g)
  for (const [, name, double, single, bare] of pairs)
    if (name?.toLowerCase() === wanted) return decoded(double ?? single ?? bare ?? '')
  return undefined
}

/** Wo das Tag endet, das bei `from` beginnt; ein `>` in Anführungszeichen zählt nicht. -1: gar nicht. */
function tagEnd(html: string, from: number): number {
  for (let at = from; at < html.length; at++) {
    const char = html[at]
    if (char === '>') return at + 1
    if (char !== '"' && char !== "'") continue
    at = html.indexOf(char, at + 1)
    if (at < 0) return -1
  }
  return -1
}

const past = (index: number, length: number): number => (index < 0 ? -1 : index + length)

interface Markup {
  /** Wo es danach weitergeht. */
  end: number
  /** Fehlt bei etwas, das niemand sieht. */
  token?: HtmlToken
}

/** Das Tag, das bei `at` beginnt, oder ein Kommentar; `undefined`: nur ein `<`. `end` ist -1, wenn es nicht endet. */
function tagAt(html: string, at: number): Markup | undefined {
  if (html.startsWith('<!--', at)) return { end: past(html.indexOf('-->', at + 4), 3) }
  if (html[at + 1] === '!' || html[at + 1] === '?') return { end: past(html.indexOf('>', at), 1) }
  const [head, slash, name] = /^<(\/?)([a-z][a-z0-9]*)/i.exec(html.slice(at, at + 24)) ?? []
  if (!head || !name) return undefined
  const end = tagEnd(html, at + head.length)
  const source = html.slice(at + head.length, end < 0 ? undefined : end - 1)
  return { end, token: slash ? { close: name.toLowerCase() } : { open: name.toLowerCase(), source } }
}

/** Hinter dem Ende eines Elements, dessen Inhalt niemand sieht. */
function afterHidden(html: string, name: string, from: number): number {
  const close = new RegExp(`</${name}`, 'gi')
  close.lastIndex = from
  return close.exec(html)?.index ?? html.length
}

/** Was bei `<` an der Stelle `at` steht; was kein ganzes Tag ist, ist Text. */
function markupAt(html: string, at: number): Markup {
  const tag = tagAt(html, at)
  if (!tag) return { end: at + 1, token: { text: '<' } }
  const { end, token } = tag
  if (end < 0) return { end: html.length, token: { text: decoded(html.slice(at)) } }
  if (token && 'open' in token && HIDDEN.test(token.open)) return { end: afterHidden(html, token.open, end) }
  return tag
}

export function* htmlTokens(html: string): Generator<HtmlToken> {
  let at = 0
  while (at < html.length) {
    const next = html.indexOf('<', at)
    const from = next < 0 ? html.length : next
    if (from > at) yield { text: decoded(html.slice(at, from)) }
    if (next < 0) return
    const { end, token } = markupAt(html, next)
    if (token) yield token
    at = end
  }
}
