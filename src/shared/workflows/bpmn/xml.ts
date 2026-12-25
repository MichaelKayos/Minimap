import { DOMParser } from '@xmldom/xmldom'

export const ns = {
  bpmn: 'http://www.omg.org/spec/BPMN/20100524/MODEL',
  bpmndi: 'http://www.omg.org/spec/BPMN/20100524/DI',
  dc: 'http://www.omg.org/spec/DD/20100524/DC',
  di: 'http://www.omg.org/spec/DD/20100524/DI',
  mm: 'urn:minimap:workflows:1'
}
export const tasks = new Map<string, string>([
  ['startEvent', 'start'],
  ['endEvent', 'end'],
  ['userTask', 'human'],
  ['serviceTask', 'service'],
  ['exclusiveGateway', 'exclusive'],
  ['parallelGateway', 'parallel'],
  ['subProcess', 'subprocess'],
  ['callActivity', 'call']
])
export interface BpmnMetadata {
  targetNamespace: string
  id?: string | undefined
  isExecutable?: string | undefined
}

// Zerlegt das ganze Dokument: Kommentar, CDATA, Verarbeitungsanweisung, Endtag (Name in 1), Starttag (Name in 2,
// `/` in 3), Text, Entität. Was in keine Form passt (4), ist kein wohlgeformtes XML. Der Parser beendet einen
// Namen bei Steuerzeichen, Leerzeichen, `/`, `>` und `=` und nimmt nur ein `/` direkt vor `>` sicher als Ende.
// Namen ohne diese Zeichen und ohne `!` oder `?` am Anfang (dort beginnt für ihn kein Element), Werte ohne `<` und
// `/>` am Stück lassen ihm keine andere Lesart: gleiches offenes Element.
const markup =
  /<!--[^]*?-->|<!\[CDATA\[[^]*?\]\]>|<\?(?!>)[^]*?\?>|<\/([^\p{Cc} "'<>/=]+)[ \t\n]*>|<(?![!?])([^\p{Cc} "'<>/=]+)(?:[ \t\n]+[^\p{Cc} "'<>/=]+[ \t\n]*=[ \t\n]*(?:"[^"<]*"|'[^'<]*'))*[ \t\n]*(\/?)>|[^<&]+|&#?\w+;|([^])/gu

// Diese beiden Elemente liest der Parser im HTML-Namensraum auf eigene, quadratische Weise.
const htmlText = /^(?:script|textarea)$/i

const foreign = (name: string | undefined, names: number, depth: number, top: number) =>
  names > 256 || depth > 500 || top > 1000 || htmlText.test(name ?? '')

/**
 * Lehnt in einem Durchgang ab, woran der Parser quadratisch hängt. `undefined`: kein wohlgeformtes XML.
 * `null`: vielleicht wohlgeformt, aber sicher kein Workflow, denn der kennt gut 20 Elementnamen, hat eine
 * Wurzel und kein `script`. Echte Dateien sind rund 5 Ebenen tief; jenseits von 500 sucht der Parser ein Präfix
 * je Element durch alle Ebenen und braucht Sekunden.
 */
export function screen(text: string) {
  const open: string[] = []
  const names = new Set<string>()
  let top = 0
  for (const [, end, name, closed, stray] of text.matchAll(markup)) {
    // Ein Endtag, das nicht zum offenen Element passt, übergeht der Parser still. Der Text davor und danach
    // bleibt dann getrennt, und ihn zusammenzufügen kostet ihn je Stelle die ganze Kinderliste.
    if (stray || (end && open.pop() !== end)) return undefined
    if (name) names.add(name)
    if (name && !closed) open.push(name)
    top += Number(!open.length)
    if (foreign(name, names.size, open.length, top)) return null
  }
  return !open.length || undefined
}

/** Liest das XML; `undefined` und `null` wie bei `screen`. Schon die erste Warnung des Parsers bricht ab. */
export function parseDocument(source: string) {
  if (/<!\s*(?:DOCTYPE|ENTITY)\b/i.test(source) || source.includes('\0') || source.length > 1_000_000) return undefined
  // Zeilenenden wie im Parser, aber schon hier: Sonst würden `\r`, leeres CDATA und `\n` unten zu einem Umbruch.
  const text = source.replace(/\r[\n\x85]?|[\x85\u2028]/g, '\n')
  const screened = screen(text)
  if (!screened) return screened
  const parser = new DOMParser({
    errorHandler: (message: string) => {
      throw new Error(message)
    }
  })
  try {
    // Auch leeres CDATA trennt Text, den der Parser dann teuer zusammenfügt. Es trägt nichts bei und entfällt;
    // Entitäten sind davor und danach vollständig. Kommentare und CDATA mit Inhalt bleiben eigene Knoten.
    const joined = text.replace(markup, (tag) => (tag === '<![CDATA[]]>' ? '' : tag))
    return parser.parseFromString(joined, 'application/xml')
  } catch {
    return undefined
  }
}

function element(n: ChildNode): n is Element {
  return n.nodeType === 1
}
export function children(parent: Node) {
  return Array.from(parent.childNodes).filter(element)
}

// Jedes nicht abgebildete Element und Attribut sperrt den Import. Damit kann kein
// späterer Speichervorgang unbemerkt fremde Erweiterungen überschreiben.
export function createReader() {
  const used = new Set<Node>()
  let invalid = false
  function attr(e: Element, name: string) {
    const attribute = name.startsWith('mm:') ? e.getAttributeNodeNS(ns.mm, name.slice(3)) : e.getAttributeNode(name)
    if (!attribute) return undefined
    used.add(attribute)
    return attribute.value
  }
  function all(parent: Node, name: string, uri: string = ns.bpmn) {
    const found = children(parent).filter((e) => e.localName === name && e.namespaceURI === uri)
    for (const e of found) used.add(e)
    return found
  }
  function one(parent: Node, name: string, uri?: string) {
    const found = all(parent, name, uri)
    if (found.length > 1) invalid = true
    return found[0]
  }
  function value(e: Element) {
    for (const node of Array.from(e.childNodes)) {
      if (node.nodeType === 3 || node.nodeType === 4) used.add(node)
    }
    return e.textContent ?? ''
  }
  function covered(node: ChildNode): boolean {
    if (node.nodeType === 3 && !node.nodeValue?.trim()) return true
    if (node.nodeType === 7 && node.nodeName === 'xml' && node.parentNode?.nodeType === 9) return true
    if (!used.has(node)) return false
    if (!element(node)) return true
    return (
      Array.from(node.attributes).every((a) => a.namespaceURI === 'http://www.w3.org/2000/xmlns/' || used.has(a)) &&
      Array.from(node.childNodes).every(covered)
    )
  }
  function complete(document: Document) {
    return !invalid && Array.from(document.childNodes).every(covered)
  }
  return {
    attr,
    all,
    one,
    value,
    complete,
    accept: (e: Element) => used.add(e),
    reject: () => {
      invalid = true
    }
  }
}
export type Reader = ReturnType<typeof createReader>
