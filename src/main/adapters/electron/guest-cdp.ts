/**
 * Was der Adapter an CDP und Aufnahme braucht, ohne Electron (design-studio/10,
 * Spike 03): jeder Aufruf mit Zeitgrenze, nach einem Absturz oder beim Schließen
 * sofort beendet (sonst hängt er), und aus den Antworten die Fakten eines
 * Elements ohne Eingabewert.
 */
import type { BrowserReason, DocumentRef, NodeRef } from '../../../shared/browser'
import type { Refused } from '../../../shared/file-problem'
import type { ElementFacts } from '../../ports/browser-host'

/** Zeitgrenzen in ms: CDP 2 s, Aufnahme (`capturePage`, `Page.captureScreenshot`) 3 s. */
export const CDP_LIMIT_MS = 2000
export const CAPTURE_LIMIT_MS = 3000

export const isRefused = (value: unknown): value is Refused<BrowserReason> =>
  typeof value === 'object' && value !== null && 'reason' in value

/** Laufende Aufrufe an einen Gast, die ein Absturz oder das Schließen beendet. */
interface CdpGate {
  /** `start` mit Zeitgrenze; scheitert er, ist das `failed`, läuft er zu lange, `timeout`. */
  run<T extends object>(start: () => Promise<T>, limitMs: number): Promise<T | Refused<BrowserReason>>
  /** Beendet jeden laufenden Aufruf sofort mit `reason`. */
  abort(reason: BrowserReason): void
}

export function createCdpGate(): CdpGate {
  const running = new Set<(refused: Refused<BrowserReason>) => void>()
  return {
    run<T extends object>(start: () => Promise<T>, limitMs: number) {
      return new Promise<T | Refused<BrowserReason>>((resolve) => {
        const finish = (value: T | Refused<BrowserReason>) => {
          if (!running.delete(abort)) return
          clearTimeout(timer)
          resolve(value)
        }
        const abort = (refused: Refused<BrowserReason>) => finish(refused)
        running.add(abort)
        const timer = setTimeout(() => finish({ reason: 'timeout' }), limitMs)
        try {
          start().then(finish, () => finish({ reason: 'failed' }))
        } catch {
          finish({ reason: 'failed' })
        }
      })
    },
    abort(reason) {
      for (const abort of [...running]) abort({ reason })
    }
  }
}

/** Ein Knoten aus `Accessibility.getPartialAXTree`, soweit gelesen; `value` wird nie gelesen. */
export interface AxNode {
  nodeId: string
  parentId?: string
  ignored?: boolean
  role?: { value?: unknown }
  name?: { value?: unknown }
  backendDOMNodeId?: number
}

/** Was `describe` von CDP sammelt. */
interface ElementAnswers {
  backendNodeId: number
  /** `DOM.describeNode`: Name und Attribute als Liste aus Name und Wert. */
  node: { localName?: string; attributes?: string[] }
  axNodes: AxNode[]
  /** `DOM.getBoxModel`, Rand als Viereck aus acht Zahlen. */
  border: number[]
  /** `CSS.getComputedStyleForNode`. */
  computed: { name: string; value: string }[]
}

/** Der Layout-Stilsatz, den `describe` meldet. */
const LAYOUT_STYLES = new Set([
  'display',
  'position',
  'box-sizing',
  'width',
  'height',
  'margin-top',
  'margin-right',
  'margin-bottom',
  'margin-left',
  'padding-top',
  'padding-right',
  'padding-bottom',
  'padding-left',
  'border-top-width',
  'border-right-width',
  'border-bottom-width',
  'border-left-width',
  'gap',
  'flex-direction',
  'align-items',
  'justify-content',
  'font-size',
  'font-weight',
  'line-height',
  'color',
  'background-color'
])

const MAX_NAME = 120
const MAX_ANCESTORS = 3
/**
 * Rollen, die einen Vorfahren benennen (Spike 05, kalibriert mit dieser Liste):
 * Landmarken, Formular, Tabelle und Zeile, Liste und Eintrag, Dialog, Gruppe.
 * Struktur (`generic`, `LabelText`, Zellen) zählt nicht.
 */
export const SEMANTIC_ROLES: ReadonlySet<string> = new Set([
  'main',
  'navigation',
  'form',
  'region',
  'search',
  'table',
  'row',
  'dialog',
  'list',
  'listitem',
  'banner',
  'complementary',
  'group',
  'contentinfo'
])

export const axText = (value: unknown): string => (typeof value === 'string' ? value : '')
const text = axText
const shortened = (name: string): string => (name.length > MAX_NAME ? `${name.slice(0, MAX_NAME - 1)}…` : name)

export function attribute(attributes: string[] | undefined, wanted: string): string | undefined {
  const list = attributes ?? []
  for (let index = 0; index + 1 < list.length; index += 2) if (list[index] === wanted) return list[index + 1]
  return undefined
}

/** Bis zu drei semantische Vorfahren, von innen nach außen; ignorierte übersprungen. */
export function semanticAncestors(start: AxNode | undefined, byId: Map<string, AxNode>): AxNode[] {
  const ancestors: AxNode[] = []
  const seen = new Set<string>()
  let current = start?.parentId ? byId.get(start.parentId) : undefined
  while (current && ancestors.length < MAX_ANCESTORS && !seen.has(current.nodeId)) {
    seen.add(current.nodeId)
    if (!current.ignored && SEMANTIC_ROLES.has(text(current.role?.value))) ancestors.push(current)
    current = current.parentId ? byId.get(current.parentId) : undefined
  }
  return ancestors
}

const ancestorsOf = (start: AxNode | undefined, byId: Map<string, AxNode>): ElementFacts['ancestors'] =>
  semanticAncestors(start, byId).map((node) => ({
    role: text(node.role?.value),
    name: shortened(text(node.name?.value))
  }))

export function boxOf(border: number[]): ElementFacts['box'] {
  const xs = border.filter((_, index) => index % 2 === 0)
  const ys = border.filter((_, index) => index % 2 === 1)
  if (!xs.length || !ys.length) return { x: 0, y: 0, width: 0, height: 0 }
  const x = Math.min(...xs)
  const y = Math.min(...ys)
  return { x, y, width: Math.max(...xs) - x, height: Math.max(...ys) - y }
}

/**
 * Rolle, Name (gekürzt), Test-ID, bis zu drei Vorfahren, Box-Modell und
 * Layout-Stilsatz. Den Wert eines Eingabefelds liefert der Accessibility-Baum mit
 * (Spike 03); er wird nie gelesen.
 */
export function elementFacts(answers: ElementAnswers): ElementFacts {
  const byId = new Map(answers.axNodes.map((node) => [node.nodeId, node]))
  const own = answers.axNodes.find((node) => node.backendDOMNodeId === answers.backendNodeId)
  const testId = attribute(answers.node.attributes, 'data-testid')
  return {
    role: text(own?.role?.value) || text(answers.node.localName),
    name: shortened(text(own?.name?.value)),
    ...(testId === undefined ? {} : { testId }),
    ancestors: ancestorsOf(own, byId),
    box: boxOf(answers.border),
    styles: layoutStyles(answers.computed)
  }
}

/** Beschreibung, Accessibility-Knoten und Rahmen eines Knotens: gemeinsam für Inspektor und Anker (design-studio/10, 13). */
export async function nodeAnswers(
  command: <T extends object>(
    document: DocumentRef,
    method: string,
    params: object
  ) => Promise<T | Refused<BrowserReason>>,
  node: NodeRef
): Promise<Omit<ElementAnswers, 'backendNodeId' | 'computed'> | Refused<BrowserReason>> {
  const params = { backendNodeId: node.backendNodeId }
  const described = await command<{ node: { localName?: string; attributes?: string[] } }>(
    node,
    'DOM.describeNode',
    params
  )
  if (isRefused(described)) return described
  const ax = await command<{ nodes: AxNode[] }>(node, 'Accessibility.getPartialAXTree', {
    ...params,
    fetchRelatives: true
  })
  if (isRefused(ax)) return ax
  const box = await command<{ model: { border: number[] } }>(node, 'DOM.getBoxModel', params)
  // Ohne Box (`display: none`) scheitert nur dieser Aufruf: Der Knoten ist da, nur
  // nicht gerendert, und heißt „verborgen“ (S13); er bekommt keinen Rahmen.
  if (isRefused(box) && box.reason !== 'failed') return box
  return { node: described.node, axNodes: ax.nodes, border: isRefused(box) ? [] : box.model.border }
}

/** Der Layout-Stilsatz aus `CSS.getComputedStyleForNode`. */
export const layoutStyles = (computed: { name: string; value: string }[]): Record<string, string> =>
  Object.fromEntries(computed.filter(({ name }) => LAYOUT_STYLES.has(name)).map(({ name, value }) => [name, value]))

/** Breite und Höhe aus dem Kopf einer PNG-Datei (IHDR); ohne Kopf 0 × 0. */
export function pngSize(png: Uint8Array): { width: number; height: number } {
  if (png.length < 24) return { width: 0, height: 0 }
  const view = new DataView(png.buffer, png.byteOffset, png.byteLength)
  return { width: view.getUint32(16), height: view.getUint32(20) }
}
