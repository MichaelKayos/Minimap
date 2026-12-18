/**
 * Der Anker eines markierten Elements und die Kandidaten der Elementliste
 * (design-studio/13, Spike 05), aus den Antworten von CDP gerechnet, ohne
 * Electron. Rolle und Name kommen aus dem Accessibility-Baum; was nur das DOM
 * weiß (Tag-Pfad, Schlüssel der Vorfahren, Schlüsselliste der Seite), liefert
 * eine Funktion in einer isolierten Welt des Gastes (`PAGE_FACTS`), die die Seite
 * nicht verändern kann. Kein Eingabewert: Der Baum nennt `value` mit, und ein
 * Name aus dem Inhalt enthält den Wert eines eingebetteten Feldes (gemessen:
 * „Speichern GEHEIM“ für einen Knopf mit Feld); solche Namen ersetzt der Text
 * ohne Felder.
 */
import * as v from 'valibot'
import {
  MAX_CANDIDATES,
  MAX_PAGE_KEYS,
  canonicalRoute,
  targetName,
  type ElementAnchor,
  type ElementCandidate,
  type PageRect
} from '../../../shared/browser-marking'
import type { ViewportSize } from '../../../shared/browser'
import { attribute, axText, boxOf, layoutStyles, semanticAncestors, type AxNode } from './guest-cdp'

/**
 * Felder, deren Inhalt ein Eingabewert ist; Knöpfe als `input` tragen ihren Namen
 * im Wert und zählen nicht.
 */
const CONTROL_SELECTOR = [
  'input:not([type=hidden]):not([type=button]):not([type=submit]):not([type=reset]):not([type=image]):not([type=checkbox]):not([type=radio])',
  'textarea',
  'select',
  '[contenteditable]:not([contenteditable="false"])'
].join(',')

/**
 * Läuft mit `Runtime.callFunctionOn` am gewählten Element, die semantischen
 * Vorfahren als Argumente: Pfad aus drei Vorfahren-Tags, Schlüsselliste der Seite
 * (offene Shadow Roots eingeschlossen), je Element der eigene Schlüssel und ob
 * sein Name einen Eingabewert enthalten kann (eingebettetes Feld, Verweis über
 * `aria-labelledby`); dann der Text ohne Felder. Liest nie `value`.
 */
export const PAGE_FACTS = `function (...ancestors) {
  const CONTROL = ${JSON.stringify(CONTROL_SELECTOR)}
  const up = (el) => el.parentElement || (el.parentNode && el.parentNode.host) || null
  const embeds = (el) => el.matches(CONTROL) || !!el.querySelector(CONTROL)
  const textOf = (root) => {
    const parts = []
    const walk = (node) => {
      for (const child of node.childNodes) {
        if (child.nodeType === 3) parts.push(child.data)
        else if (child.nodeType === 1 && !child.matches(CONTROL) && !/^(SCRIPT|STYLE|TEMPLATE)$/.test(child.tagName)) walk(child)
      }
    }
    walk(root)
    return parts.join(' ').replace(/\\s+/g, ' ').trim().slice(0, 240)
  }
  const info = (el) => {
    const ids = (el.getAttribute('aria-labelledby') || '').split(/\\s+/).filter(Boolean)
    const refs = ids.map((id) => el.ownerDocument.getElementById(id)).filter(Boolean)
    const labelled = (el.getAttribute('aria-label') || '').trim() !== ''
    const unsafe = refs.length ? refs.some(embeds) : !labelled && !el.matches(CONTROL) && !!el.querySelector(CONTROL)
    const key = el.getAttribute('data-testid')
    return { unsafe, text: unsafe ? (refs.length ? refs.map(textOf).join(' ') : textOf(el)) : '', key }
  }
  const path = []
  for (let parent = up(this); parent && path.length < 3; parent = up(parent)) path.push(parent.localName)
  const keys = []
  const seen = new Set()
  const collect = (root) => {
    for (const el of root.querySelectorAll('*')) {
      if (keys.length >= ${MAX_PAGE_KEYS}) return
      const key = el.getAttribute('data-testid')
      if (key !== null && !seen.has(key)) {
        seen.add(key)
        keys.push(key)
      }
      if (el.shadowRoot) collect(el.shadowRoot)
    }
  }
  collect(this.ownerDocument)
  return { path, keys, self: info(this), ancestors: ancestors.map(info) }
}`

const limited = (max: number) => v.pipe(v.string(), v.maxLength(max))
const elementInfo = v.object({ unsafe: v.boolean(), text: limited(240), key: v.nullable(limited(256)) })

/** Die Antwort von `PAGE_FACTS`, fremd und darum geprüft. */
export const pageFactsSchema = v.object({
  path: v.pipe(v.array(limited(64)), v.maxLength(3)),
  keys: v.pipe(v.array(limited(256)), v.maxLength(MAX_PAGE_KEYS)),
  self: elementInfo,
  ancestors: v.pipe(v.array(elementInfo), v.maxLength(3))
})
type PageFacts = v.InferOutput<typeof pageFactsSchema>

/** Was `anchorOf` von CDP und aus der isolierten Welt sammelt. */
interface AnchorAnswers {
  backendNodeId: number
  url: string
  viewport: ViewportSize
  /** Wie weit die Seite gerollt ist (CSS-Pixel), für die Box in Dokumentkoordinaten. */
  scroll: { x: number; y: number }
  node: { localName?: string; attributes?: string[] }
  axNodes: AxNode[]
  /** `DOM.getBoxModel`, im Viewport. */
  border: number[]
  computed: { name: string; value: string }[]
  page: PageFacts
}

/** Der Name, wie der Anker ihn hält: aus dem Baum, oder ohne Felder, wenn er einen Wert enthalten kann. */
const safeName = (axName: unknown, info: PageFacts['self'] | undefined): string =>
  targetName(info?.unsafe ? info.text : axText(axName))

/** Die semantischen Vorfahren aus dem AX-Baum; `semanticAncestors` liefert sie für `PAGE_FACTS`. */
export const ancestorNodes = (backendNodeId: number, axNodes: AxNode[]): AxNode[] =>
  semanticAncestors(
    axNodes.find((node) => node.backendDOMNodeId === backendNodeId),
    new Map(axNodes.map((node) => [node.nodeId, node]))
  )

/** Die Box des Viewports plus Rollweg: in Dokumentkoordinaten. */
const inDocument = (box: PageRect, scroll: { x: number; y: number }): PageRect => ({
  ...box,
  x: box.x + scroll.x,
  y: box.y + scroll.y
})

export function anchorOf(answers: AnchorAnswers): ElementAnchor {
  const { node, page } = answers
  const own = answers.axNodes.find((item) => item.backendDOMNodeId === answers.backendNodeId)
  const testId = attribute(node.attributes, 'data-testid')
  const htmlId = attribute(node.attributes, 'id')
  const classes = (attribute(node.attributes, 'class') ?? '').split(/\s+/u).filter(Boolean)
  return {
    route: canonicalRoute(answers.url),
    viewport: answers.viewport,
    tag: node.localName ?? '',
    role: axText(own?.role?.value) || (node.localName ?? ''),
    name: safeName(own?.name?.value, page.self),
    ...(testId === undefined ? {} : { testId }),
    ...(htmlId ? { htmlId } : {}),
    classes: [...new Set(classes)].sort().slice(0, 64),
    ancestors: ancestorNodes(answers.backendNodeId, answers.axNodes).map((ancestor, index) => {
      const info = page.ancestors[index]
      return {
        role: axText(ancestor.role?.value),
        name: safeName(ancestor.name?.value, info),
        ...(info?.key ? { key: info.key } : {})
      }
    }),
    path: page.path,
    box: inDocument(boxOf(answers.border), answers.scroll),
    styles: layoutStyles(answers.computed),
    keys: page.keys
  }
}

/** Ein Knoten aus `Accessibility.getFullAXTree`, soweit die Elementliste ihn liest. */
export interface FullAxNode extends AxNode {
  childIds?: string[]
  name?: {
    value?: unknown
    sources?: { attributeValue?: { relatedNodes?: { backendDOMNodeId?: number }[] } }[]
  }
}

/** Rollen, die kein eigenes Ziel sind: Text, Struktur, Dokument. */
const PLAIN_ROLES = new Set([
  'StaticText',
  'InlineTextBox',
  'LineBreak',
  'LabelText',
  'ListMarker',
  'generic',
  'none',
  'presentation',
  'RootWebArea',
  'Iframe',
  'paragraph'
])
/** Rollen, deren Inhalt ein Eingabewert ist; ein Name, der sie einschließt, kann ihn enthalten. */
const VALUE_ROLES = new Set(['textbox', 'searchbox', 'combobox', 'spinbutton', 'slider', 'listbox'])

/**
 * Die benannten Elemente der Seite für den Tastaturweg, in der Reihenfolge des
 * Baums, höchstens `MAX_CANDIDATES`. Ein Element, dessen Name den Wert eines
 * Feldes enthalten kann (Feld im Inhalt oder im verwiesenen Element), fehlt;
 * markieren lässt es sich weiter mit der Maus.
 */
export function namedCandidates(nodes: FullAxNode[]): ElementCandidate[] {
  const byId = new Map(nodes.map((node) => [node.nodeId, node]))
  const byBackend = new Map(nodes.flatMap((node) => (node.backendDOMNodeId ? [[node.backendDOMNodeId, node]] : [])))
  /** Ein Feld unter `node`, außer `self` (das Feld, dessen Name gefragt ist, hat seinen Wert nicht im Namen). */
  const holdsValue = (node: FullAxNode | undefined, self: string, seen = new Set<string>()): boolean => {
    if (!node || seen.has(node.nodeId)) return false
    seen.add(node.nodeId)
    return (node.childIds ?? []).some((id) => {
      const child = byId.get(id)
      if (!child || child.nodeId === self) return false
      return VALUE_ROLES.has(axText(child.role?.value)) || holdsValue(child, self, seen)
    })
  }
  const related = (node: FullAxNode): FullAxNode[] =>
    (node.name?.sources ?? []).flatMap((source) =>
      (source.attributeValue?.relatedNodes ?? []).flatMap(({ backendDOMNodeId }) => {
        const found = backendDOMNodeId === undefined ? undefined : byBackend.get(backendDOMNodeId)
        return found ? [found] : []
      })
    )
  const unsafe = (node: FullAxNode): boolean =>
    holdsValue(node, node.nodeId) ||
    related(node).some(
      (other) =>
        (other.nodeId !== node.nodeId && VALUE_ROLES.has(axText(other.role?.value))) || holdsValue(other, node.nodeId)
    )
  const candidates: ElementCandidate[] = []
  for (const node of nodes) {
    if (candidates.length >= MAX_CANDIDATES) break
    const role = axText(node.role?.value)
    const name = targetName(axText(node.name?.value))
    if (node.ignored || !node.backendDOMNodeId || !name || !role || PLAIN_ROLES.has(role)) continue
    if (!unsafe(node)) candidates.push({ backendNodeId: node.backendDOMNodeId, role, name })
  }
  return candidates
}
