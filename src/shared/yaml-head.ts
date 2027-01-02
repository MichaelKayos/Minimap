/**
 * Liest das YAML im Kopf einer fremden Datei, ohne dass sie den Leser aufhalten kann: Rund 1 KB verschachtelter
 * Sammlungen als Schlüssel hielt `toJS` von `yaml` minutenlang fest, viele Schlüssel dessen Suche nach doppelten.
 * Rein, ohne Node und ohne Texte, weil das Projekt-Kit die Leser bündelt (ADR 0055).
 */
import {
  Composer,
  CST,
  isAlias,
  isCollection,
  isMap,
  isPair,
  isScalar,
  isSeq,
  Lexer,
  Pair,
  Parser,
  YAMLMap,
  type Document,
  type YAMLSeq
} from 'yaml'

/** Länger liest Minimap keinen Kopf, in Zeichen, wenn der Leser nichts anderes angibt. */
export const MAX_HEAD = 65_536

interface YamlHeadOptions {
  /**
   * Was der Leser übergeht: ohne Angabe nichts, `warnings` etwa unbekannte Tags, `errors` dazu jeden Fehler im YAML
   * und doppelte Schlüssel; dann gilt, was sich lesen ließ.
   */
  ignore?: 'warnings' | 'errors'
  /** `failsafe` lässt jeden Wert Text (`007`, `true`), sonst gelten die Typen des Kerns von YAML 1.2. */
  schema?: 'core' | 'failsafe'
  /**
   * Die Grenze in Zeichen, wenn Minimap selbst längere Köpfe schreibt. Die gemessenen Formen wachsen gleichmäßig mit
   * der Länge: Die teuerste, lauter schließende Klammern, brauchte bei 512.000 Zeichen, der höchsten Grenze eines
   * Lesers, zwei bis fünf Sekunden, gemessen neben anderen Testläufen.
   */
  maxLength?: number
}

/** So viele Schritte darf das Umwandeln der Schlüssel zu Text kosten: je Schlüssel geht `toJS` alle Anker durch. */
const MAX_KEY_STEPS = 1_000_000

const MERGE = 'tag:yaml.org,2002:merge'

/**
 * So viele Umbrüche, Einrückungen und Kommentare dürfen aufeinander folgen, das sind bis zu 1.000 Leer- oder 500
 * Kommentarzeilen. `yaml` geht eine solche Folge je schließender Ebene und je Kommentar darin wieder durch. Eine
 * Grenze für die Tiefe reicht dafür nicht: Kommentare nach Leerzeilen brauchen keine.
 */
const MAX_TRIVIA = 1000

const isTrivia = (lexeme: string): boolean => /^[ \t\r\n#]/.test(lexeme)

/**
 * Was der Parser liest, Stück für Stück. Zuletzt `undefined` bei einer zu langen Folge von Leer- und Kommentarzeilen und
 * bei einer Direktive (`%TAG`, `%YAML`): Ein Kopf braucht keine, und je Tag und Dokument ginge `yaml` alle `%TAG` durch.
 * Leerzeilen und `%` in einem Wert gehören für den Lexer zum Wert.
 */
function* tokensOf(yaml: string): Generator<CST.Token | undefined, void> {
  const parser = new Parser()
  let trivia = 0
  for (const lexeme of new Lexer().lex(yaml)) {
    trivia = isTrivia(lexeme) ? trivia + 1 : 0
    if (trivia > MAX_TRIVIA) {
      yield undefined
      return
    }
    for (const token of parser.next(lexeme)) {
      if (token.type === 'directive') {
        yield undefined
        return
      }
      yield token
    }
  }
  yield* parser.end()
}

/**
 * Das erste Dokument, gelesen und so, wie es im Text steht. `more`: wo ein weiteres beginnt; das baut es nicht.
 * `undefined`, wenn `tokensOf` ablehnt, mit `single` auch schon beim zweiten Dokument: Jedes bis zum Ende zu lesen und
 * zu bauen kostete bei 512.000 Zeichen Sekunden.
 */
function firstDocument(
  yaml: string,
  composer: Composer,
  single: boolean
): { document: Document | undefined; source: CST.Document | undefined; more: number | undefined } | undefined {
  let source: CST.Document | undefined
  let more: number | undefined
  for (const token of tokensOf(yaml)) {
    if (!token) return undefined
    if (token.type === 'document') {
      if (source && single) return undefined
      if (source) more ??= token.offset
      else source = token
    }
    // Der Generator baut erst beim Abruf und gibt das erste Dokument frühestens mit dem zweiten heraus.
    if (more === undefined) composer.next(token).next()
  }
  const [document] = composer.end(true, yaml.length)
  return { document, source, more }
}

/**
 * Wo `yaml` nach einem Schlüssel etwas ohne Meldung übergeht: Steht er mit `?` da, aber ohne `:`, fällt weg, was folgt,
 * etwa die Liste in `? a` und darunter `- b` oder das Tag in `? "a" !b`. Andere Stellen, die `yaml` auslässt, meldet es.
 */
function skippedAfterKey({ key, sep = [], value }: CST.CollectionItem): number | undefined {
  if (!key || sep.some(({ type }) => type === 'map-value-ind')) return undefined
  return (sep.find(({ type }) => type === 'tag' || type === 'anchor') ?? value)?.offset
}

/** Alle Stellen im Dokument, an denen etwas so wegfällt. Ein eigener Gang statt `CST.visit`, das je Ebene den Weg kopiert. */
function skippedIn({ value: root }: CST.Document): number[] {
  const tokens = root ? [root] : []
  const skipped: number[] = []
  for (const token of tokens) {
    if (!('items' in token)) continue
    for (const item of token.items) {
      const at = skippedAfterKey(item)
      if (at !== undefined) skipped.push(at)
      tokens.push(...[item.key, item.value].filter((child) => child != null))
    }
  }
  return skipped
}

const isBare = (node: { tag?: string; anchor?: string }): boolean => !node.tag && !node.anchor
const isSimple = (node: unknown): boolean => !node || (isScalar(node) && isBare(node))

/**
 * Eine Sammlung nur aus einfachen Werten ohne Tag und Anker, etwa der Schlüssel in `{{path}}`. Erst Sammlungen darin
 * machen `toJS` teuer, je Ebene ein Vielfaches.
 */
const isFlat = (key: YAMLMap | YAMLSeq): boolean =>
  isBare(key) && key.items.every((item) => (isPair(item) ? isSimple(item.key) && isSimple(item.value) : isSimple(item)))

/** Ein Schlüssel, den kein Kopf braucht: eine Sammlung, die nicht flach ist, oder das Zusammenführen mit `<<`. */
const isRefused = (key: unknown): boolean => (isCollection(key) ? !isFlat(key) : isScalar(key) && key.tag === MERGE)

const valueOf = (node: unknown): unknown => (isScalar(node) ? node.value : null)

/** Der Name, unter dem `toJS` einen Schlüssel ablegt: `1` und `"1"` heißen gleich, ein leerer und `null` heißen `''`. */
function nameOf(key: unknown, document: Document): string {
  if (!isCollection(key)) return String(valueOf(key) ?? '')
  const alone = new YAMLMap()
  alone.items.push(new Pair(key, null))
  return Object.keys(alone.toJS(document) as object)[0] ?? ''
}

/** Wo in einem Abschnitt der erste Schlüssel steht, dessen Namen schon ein anderer hat. */
function duplicateIn({ items }: YAMLMap, document: Document): number | undefined {
  const names = new Set<string>()
  for (const { key } of items.length > 1 ? items : []) {
    const name = nameOf(key, document)
    if (names.has(name)) return (isScalar(key) || isCollection(key) ? key.range?.[0] : undefined) ?? 0
    names.add(name)
  }
  return undefined
}

/** Eine Dezimalzahl als Ziffern ohne Nullen am Rand und Exponent; `undefined` für jede andere, etwa `0x1F` und `.inf`. */
function digitsOf(text: string): string | undefined {
  const [, whole, fraction = '', exponent = '0'] = /^[-+]?(\d*)\.?(\d*)(?:e([-+]?\d+))?$/i.exec(text) ?? []
  if (whole === undefined) return undefined
  const digits = (whole + fraction).replace(/^0+/, '')
  let end = digits.length
  while (digits[end - 1] === '0') end--
  return end ? `${digits.slice(0, end)}e${Number(exponent) - fraction.length + digits.length - end}` : '0'
}

/** Ob JavaScript die Zahl genau so hält, wie sie im Text steht; `12345678901234567890` würde beim Schreiben eine andere. */
function isExact(value: number, source: string): boolean {
  const digits = digitsOf(source)
  if (digits === undefined) return !Number.isFinite(value) || Number.isSafeInteger(value)
  return digits === digitsOf(String(value))
}

/** Eine Zahl, die JavaScript nicht genau hält, oder ein Schlüssel, der danach anders heißt (`1.10`, `null`, `True`). */
function isAltered(node: unknown): boolean {
  if (isPair(node)) {
    const { key } = node
    return isScalar(key) && typeof key.value !== 'string' && String(key.value ?? '') !== (key.source ?? '')
  }
  return isScalar(node) && typeof node.value === 'number' && !isExact(node.value, node.source ?? '')
}

function childrenOf(node: unknown): readonly unknown[] {
  if (isPair(node)) return [node.key, node.value]
  return isCollection(node) ? node.items : []
}

/**
 * Alle Knoten des Dokuments. `undefined` beim ersten Verweis oder abgelehnten Schlüssel. Ein eigener Gang statt
 * `visit`, weil das je Ebene den ganzen Weg kopiert.
 */
function nodesOf(document: Document): unknown[] | undefined {
  const nodes: unknown[] = [document.contents]
  for (const node of nodes) {
    if (isAlias(node) || (isPair(node) && isRefused(node.key))) return undefined
    for (const child of childrenOf(node)) nodes.push(child)
  }
  return nodes
}

/**
 * Ob eine Liste mit dem Tag `!!omap` einen Schlüssel zweimal hat. `readYamlHead` liest sie als gewöhnliche Liste; wer
 * den Kopf danach schreibt, lehnt sie damit ab, wie `yaml` selbst.
 */
export function repeatsOrderedKey(document: Document): boolean {
  if (!document.warnings.length) return false
  return (nodesOf(document) ?? []).some((node) => {
    if (!isSeq(node) || node.tag !== 'tag:yaml.org,2002:omap') return false
    const names = node.items.flatMap((item) => (isMap(item) ? item.items : [])).map(({ key }) => nameOf(key, document))
    return new Set(names).size < names.length
  })
}

const hasAnchor = (node: unknown): boolean => (isScalar(node) || isCollection(node)) && Boolean(node.anchor)
const hasWrittenKey = (node: unknown): boolean => isPair(node) && isCollection(node.key)

/** Die kleinste Stelle; ohne `Math.min(...)`, das bei vielen Fehlern den Aufrufstapel sprengte. */
const earliest = (places: readonly number[]): number | undefined =>
  places.reduce<number | undefined>((first, at) => (first === undefined || at < first ? at : first), undefined)

/**
 * Ob sich das Dokument ohne Verweise und abgelehnte Schlüssel und in höchstens `MAX_KEY_STEPS` umwandeln lässt, sonst
 * `undefined`. `duplicate`: wo der erste doppelte Schlüssel steht; `altered`: Das Umwandeln ändert eine Angabe.
 */
function inspect(document: Document): { duplicate: number | undefined; altered: boolean } | undefined {
  const nodes = nodesOf(document)
  if (!nodes) return undefined
  const steps = nodes.filter(hasAnchor).length * nodes.filter(hasWrittenKey).length
  if (steps > MAX_KEY_STEPS) return undefined
  const duplicates = nodes.filter((node) => isMap(node)).flatMap((map) => duplicateIn(map, document) ?? [])
  return { duplicate: earliest(duplicates), altered: nodes.some(isAltered) }
}

/** Was am Kopf nicht stimmt, und wo, in Zeichen ab seinem Anfang. */
interface YamlFault {
  kind: 'syntax' | 'duplicate-key' | 'second-document'
  at: number
}

/** Was `readYamlHead` aus einem Kopf liest. */
interface YamlHead {
  document: Document
  data: unknown
  faulty: boolean
  fault: YamlFault | undefined
  lossy: boolean
  skipped: readonly number[]
}

/** Die erste Stelle, die nicht stimmt. */
function faultOf({ errors }: Document, duplicate: number | undefined, more: number | undefined): YamlFault | undefined {
  const places = [
    { kind: 'syntax', at: earliest(errors.map(({ pos }) => pos[0])) },
    { kind: 'duplicate-key', at: duplicate },
    { kind: 'second-document', at: more }
  ] as const
  return places.flatMap(({ kind, at }) => (at === undefined ? [] : { kind, at })).sort((a, b) => a.at - b.at)[0]
}

/**
 * Das Dokument und seine Daten. `undefined`, wenn der Kopf zu lang oder fehlerhaft ist oder Direktiven, Verweise,
 * `!!merge`, eine zu lange Folge von Leer- und Kommentarzeilen (`MAX_TRIVIA`) oder als Schlüssel eine Sammlung
 * enthält, die nicht flach ist. Tags wie `!!omap`, `!!set` oder `!!binary` gelten als unbekannt: eine Warnung, ihr
 * Wert bleibt Liste, Abschnitt oder Text. `faulty` nennt mit `ignore: 'errors'`, dass der Leser Fehler, weitere
 * Dokumente oder doppelte Schlüssel überging, `fault` die erste Stelle davon; so liest niemand den Kopf dafür ein
 * zweites Mal. Von doppelten Schlüsseln gilt der letzte. `lossy` ist, was `yaml` nicht meldet: In `data` fehlt eine
 * Angabe oder hat einen anderen Wert. Wer den Kopf aus `data` neu schreibt, darf es nur ohne beides; unbekannte Tags
 * stehen in den Warnungen. Wer nur eine Stelle ersetzt (`patchYamlHead`), verliert höchstens, was in `skipped` steht:
 * wo eine Angabe beginnt, die `data` und `document` fehlt.
 */
export function readYamlHead(
  yaml: string,
  { ignore, schema = 'core', maxLength = MAX_HEAD }: YamlHeadOptions = {}
): YamlHead | undefined {
  if (yaml.length > maxLength) return undefined
  try {
    // Der `Composer` statt `parseDocument`, das den Text noch einmal läse; auch dort gilt das erste Dokument.
    const composer = new Composer({
      schema,
      // `yaml` sucht doppelte Schlüssel je Schlüssel in allen vorigen; das prüft `inspect` in einem Gang.
      uniqueKeys: false,
      // `!!omap` sucht doppelte Schlüssel schon beim Parsen je Schlüssel in allen vorigen.
      resolveKnownTags: false,
      prettyErrors: false,
      // `error` statt `warn`: Zu einem Platzhalter wie `{{path}}` schriebe `toJS` sonst eine Warnung auf die Konsole.
      logLevel: 'error'
    })
    const first = firstDocument(yaml, composer, ignore !== 'errors')
    const document = first?.document
    const found = document && inspect(document)
    if (!found) return undefined
    const fault = faultOf(document, found.duplicate, first.more)
    if (fault && ignore !== 'errors') return undefined
    if (!ignore && document.warnings.length) return undefined
    const skipped = first.source ? skippedIn(first.source) : []
    const lossy = found.altered || skipped.length > 0
    return { document, data: document.toJS({ maxAliasCount: 0 }), faulty: fault !== undefined, fault, lossy, skipped }
  } catch {
    // Zu tief verschachtelt für den Aufrufstapel.
    return undefined
  }
}
