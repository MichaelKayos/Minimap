/**
 * Die Elemente einer Gastseite für das Wiederfinden (design-studio/19, Spike 05),
 * aus den Antworten von CDP gerechnet, ohne Electron: `DOM.getDocument` mit
 * `pierce` und `Accessibility.getFullAXTree`. Rolle und Name kommen aus dem
 * Accessibility-Baum und folgen derselben Regel wie der Anker
 * (`guest-anchor.ts`): Kann ein Name einen Eingabewert enthalten (Feld im
 * Inhalt oder im verwiesenen Element), gilt der Text ohne Felder. Was die
 * Seite selbst nicht sehen kann, durchsucht das Studio auch nicht: geschlossene
 * Shadow Roots, die Innereien der Browser-Felder und Iframes. Ein Element ohne
 * Knoten im Baum (`display: none`) bekommt Rolle und Namen aus dem DOM (S13).
 */
import { canonicalRoute, targetName, type AnchorAncestor, type PageRect } from '../../../shared/browser-marking'
import { kindOf, type PageElement, type PageFacts, type PageWanted } from '../../../shared/studio/reanchor'
import { SEMANTIC_ROLES, attribute, axText, semanticAncestors, type AxNode } from './guest-cdp'

/** Ein Knoten aus `DOM.getDocument`, soweit gelesen; `value` wird nie gelesen. */
export interface DomNode {
  backendNodeId: number
  nodeType: number
  localName?: string
  nodeValue?: string
  attributes?: string[]
  children?: DomNode[]
  shadowRoots?: DomNode[]
  shadowRootType?: string
}

/** Was eine Seite für das Wiederfinden ausmacht, bevor die Boxen geholt sind. */
interface PageScan {
  route: string
  keys: string[]
  /** Alle Elemente, die die Seite selbst sehen kann, ohne Box. */
  elements: PageElement[]
  opaque: boolean
}

/** Die Felder, deren Inhalt ein Eingabewert ist (wie `CONTROL_SELECTOR` des Ankers). */
const NOT_A_FIELD = new Set(['hidden', 'button', 'submit', 'reset', 'image', 'checkbox', 'radio'])
const SKIPPED_TEXT = new Set(['script', 'style', 'template'])
const MAX_TEXT = 240
const MAX_PATH = 3
const MAX_CLASSES = 64

/** Rollen aus dem Tag, nur für Elemente ohne Knoten im Baum (Spike 05, Annäherung im DOM). */
const TAG_ROLES: Readonly<Record<string, string>> = {
  button: 'button',
  summary: 'button',
  textarea: 'textbox',
  select: 'combobox',
  tr: 'row',
  li: 'listitem',
  article: 'article',
  h1: 'heading',
  h2: 'heading',
  h3: 'heading',
  h4: 'heading',
  h5: 'heading',
  h6: 'heading',
  nav: 'navigation',
  main: 'main',
  form: 'form',
  table: 'table',
  ul: 'list',
  ol: 'list',
  dialog: 'dialog',
  header: 'banner',
  footer: 'contentinfo',
  aside: 'complementary'
}
const NAME_FROM_CONTENT = new Set(['button', 'link', 'heading', 'row', 'listitem', 'article'])

interface Placed {
  node: DomNode
  parent: DomNode | undefined
}

const isElement = (node: DomNode): boolean => node.nodeType === 1
const tagOf = (node: DomNode): string => node.localName ?? ''

function isField(node: DomNode): boolean {
  const tag = tagOf(node)
  if (tag === 'textarea' || tag === 'select') return true
  if (tag === 'input') return !NOT_A_FIELD.has((attribute(node.attributes, 'type') ?? 'text').toLowerCase())
  const editable = attribute(node.attributes, 'contenteditable')
  return editable !== undefined && editable !== 'false'
}

/** Ein Feld unter `node`, wie `querySelector` es fände: ohne Shadow Roots. */
const holdsField = (node: DomNode): boolean =>
  (node.children ?? []).some((child) => isElement(child) && (isField(child) || holdsField(child)))

/** Der Text ohne Felder, wie `textOf` des Ankers. */
function textOf(root: DomNode): string {
  const parts: string[] = []
  const walk = (node: DomNode): void => {
    for (const child of node.children ?? []) {
      if (child.nodeType === 3) parts.push(child.nodeValue ?? '')
      else if (isElement(child) && !isField(child) && !SKIPPED_TEXT.has(tagOf(child))) walk(child)
    }
  }
  walk(root)
  return parts.join(' ').replace(/\s+/gu, ' ').trim().slice(0, MAX_TEXT)
}

/**
 * Alle Elemente in Dokumentreihenfolge mit ihrem Elternelement (über die Grenze
 * eines offenen Shadow Roots zum Wirt); geschlossene und Browser-eigene Shadow
 * Roots, Iframes und Vorlagen bleiben draußen. `opaque`: Es gibt geschlossene
 * Shadow Roots oder Canvas.
 */
function walkPage(root: DomNode): { placed: Placed[]; opaque: boolean } {
  const placed: Placed[] = []
  let opaque = false
  const visit = (node: DomNode, parent: DomNode | undefined): void => {
    if (isElement(node)) {
      placed.push({ node, parent })
      if (tagOf(node) === 'canvas') opaque = true
    }
    const next = isElement(node) ? node : parent
    for (const child of node.children ?? []) visit(child, next)
    for (const shadow of node.shadowRoots ?? []) {
      if (shadow.shadowRootType === 'open') visit(shadow, next)
      else if (shadow.shadowRootType === 'closed') opaque = true
    }
  }
  visit(root, undefined)
  return { placed, opaque }
}

/**
 * Die Seite ohne Boxen: Route, Schlüssel (`data-testid`), Elemente mit Rolle,
 * Name, Vorfahren und Pfad. Eine `id`, auf die `aria-labelledby` zeigt, wird im
 * ganzen Dokument gesucht, wie `getElementById` des Ankers.
 */
export function scanPage(url: string, root: DomNode, axNodes: AxNode[]): PageScan {
  const { placed, opaque } = walkPage(root)
  const parentOf = new Map(placed.map(({ node, parent }) => [node.backendNodeId, parent]))
  const byHtmlId = new Map<string, DomNode>()
  for (const { node } of placed) {
    const id = attribute(node.attributes, 'id')
    if (id && !byHtmlId.has(id)) byHtmlId.set(id, node)
  }
  const axById = new Map(axNodes.map((node) => [node.nodeId, node]))
  const axByBackend = new Map(
    axNodes.flatMap((node) => (node.backendDOMNodeId && !node.ignored ? [[node.backendDOMNodeId, node] as const] : []))
  )
  const domByBackend = new Map(placed.map(({ node }) => [node.backendNodeId, node]))

  /** Wie `info` des Ankers: der Text ohne Felder, wenn der Name einen Wert enthalten kann. */
  const safeName = (node: DomNode, axName: string): string => {
    const refs = (attribute(node.attributes, 'aria-labelledby') ?? '')
      .split(/\s+/u)
      .filter(Boolean)
      .flatMap((id) => byHtmlId.get(id) ?? [])
    const labelled = (attribute(node.attributes, 'aria-label') ?? '').trim() !== ''
    const embeds = (other: DomNode) => isField(other) || holdsField(other)
    const unsafe = refs.length ? refs.some(embeds) : !labelled && !isField(node) && holdsField(node)
    if (!unsafe) return targetName(axName)
    return targetName(refs.length ? refs.map(textOf).join(' ') : textOf(node))
  }

  /** Rolle und Name aus dem Baum; ohne Knoten im Baum aus dem DOM. */
  const roleAndName = (node: DomNode): { role: string; name: string } => {
    const ax = axByBackend.get(node.backendNodeId)
    if (ax) return { role: axText(ax.role?.value) || tagOf(node), name: safeName(node, axText(ax.name?.value)) }
    const role = domRole(node)
    const label = attribute(node.attributes, 'aria-label')?.trim()
    const name = label || (NAME_FROM_CONTENT.has(role) ? textOf(node) : '')
    return { role, name: safeName(node, name) }
  }

  const ancestor = (role: string, dom: DomNode | undefined, axName: string): AnchorAncestor => {
    const key = dom && attribute(dom.attributes, 'data-testid')
    return { role, name: dom ? safeName(dom, axName) : targetName(axName), ...(key ? { key } : {}) }
  }

  /** Wie der Anker über den Baum; ein Element ohne Knoten im Baum über seine Eltern im DOM. */
  const ancestorsOf = (node: DomNode): AnchorAncestor[] => {
    const own = axByBackend.get(node.backendNodeId)
    if (own)
      return semanticAncestors(own, axById).map((found) =>
        ancestor(
          axText(found.role?.value),
          found.backendDOMNodeId === undefined ? undefined : domByBackend.get(found.backendDOMNodeId),
          axText(found.name?.value)
        )
      )
    const list: AnchorAncestor[] = []
    for (let up = parentOf.get(node.backendNodeId); up && list.length < MAX_PATH; up = parentOf.get(up.backendNodeId)) {
      const ax = axByBackend.get(up.backendNodeId)
      const role = ax ? axText(ax.role?.value) : domRole(up)
      const name = ax ? axText(ax.name?.value) : (attribute(up.attributes, 'aria-label') ?? '')
      if (SEMANTIC_ROLES.has(role)) list.push(ancestor(role, up, name))
    }
    return list
  }

  const pathOf = (node: DomNode): string[] => {
    const path: string[] = []
    for (let up = parentOf.get(node.backendNodeId); up && path.length < MAX_PATH; up = parentOf.get(up.backendNodeId))
      path.push(tagOf(up))
    return path
  }

  const keys: string[] = []
  const elements = placed.map(({ node }): PageElement => {
    const testId = attribute(node.attributes, 'data-testid')
    if (testId !== undefined && !keys.includes(testId)) keys.push(testId)
    const htmlId = attribute(node.attributes, 'id')
    const classes = (attribute(node.attributes, 'class') ?? '').split(/\s+/u).filter(Boolean)
    return {
      backendNodeId: node.backendNodeId,
      tag: tagOf(node),
      ...roleAndName(node),
      ...(testId === undefined ? {} : { testId }),
      ...(htmlId ? { htmlId } : {}),
      classes: [...new Set(classes)].sort().slice(0, MAX_CLASSES),
      ancestors: ancestorsOf(node),
      path: pathOf(node)
    }
  })
  return { route: canonicalRoute(url), keys, elements, opaque }
}

function domRole(node: DomNode): string {
  const explicit = attribute(node.attributes, 'role')?.split(/\s+/u)[0]
  if (explicit) return explicit
  const tag = tagOf(node)
  if (tag === 'a') return attribute(node.attributes, 'href') === undefined ? 'generic' : 'link'
  if (tag === 'input') {
    const type = (attribute(node.attributes, 'type') ?? 'text').toLowerCase()
    if (type === 'button' || type === 'submit' || type === 'reset') return 'button'
    return type === 'search' ? 'searchbox' : 'textbox'
  }
  return TAG_ROLES[tag] ?? 'generic'
}

/** Die Elemente, die als Kandidat eines der Anker in Frage kommen: gleiche Art oder gleicher Schlüssel. */
export function wantedElements(elements: readonly PageElement[], wanted: PageWanted): PageElement[] {
  const kinds = new Set(wanted.roles.map(kindOf))
  const keys = new Set(wanted.keys)
  return elements.filter(
    (element) => kinds.has(kindOf(element.role)) || (element.testId !== undefined && keys.has(element.testId))
  )
}

/** Die Seite mit Boxen in Dokumentkoordinaten; ein Element ohne Box ist nicht gerendert. */
export function pageFactsOf(
  scan: PageScan,
  elements: readonly PageElement[],
  boxes: ReadonlyMap<number, PageRect | undefined>,
  viewport: { width: number; height: number },
  scroll: { x: number; y: number }
): PageFacts {
  return {
    route: scan.route,
    viewport,
    keys: scan.keys,
    opaque: scan.opaque,
    elements: elements.map((element) => {
      const box = boxes.get(element.backendNodeId)
      return box ? { ...element, box: { ...box, x: box.x + scroll.x, y: box.y + scroll.y } } : element
    })
  }
}
