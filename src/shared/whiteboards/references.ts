/**
 * Bezüge eines Boards behalten oder neutralisieren, wenn sein Inhalt an einen anderen Ort kommt:
 * als Vorlage (whiteboard-vorlagen/01, Entscheidung 8), beim Kopieren und Verschieben zwischen den
 * Speicherbereichen (whiteboards/07, Entscheidung 16) und beim Austausch zwischen Projekten
 * (whiteboard-vorlagen/07, Entscheidung 11).
 *
 * Rein: Was im Ziel zulässig ist, entscheidet der Aufrufer (`ReferencePolicy`); er prüft vorher,
 * welche Dateien das Ziel erreicht (`fileReferences` nennt sie). Ein Knoten mit einem Bezug, den
 * das Ziel nicht zulässt, wird ein neutraler Platzhalter: ein leerer Textknoten mit derselben ID,
 * Lage, Größe und Farbe, damit Verbindungen bleiben. Er trägt weder Quellinhalt noch Pfad.
 * Bezüge auf Sessions bleiben nie (laufende Arbeit gehört zum Ursprung). Persönliches unter
 * `minimap` (`NOT_CARRIED`) fällt an Knoten, Kanten und Board weg, ebenso die Seite, zu der das Original gehört; alles
 * andere bleibt stehen.
 */
import type { CanvasDoc, CanvasEdge, CanvasNode } from '../canvas/model'
import { sourceRefOf } from '../canvas/source-ref'
import { isRecord } from '../util/as-object'

/**
 * Schlüssel unter `minimap`, die nie mitgehen: persönliche Ausgaben, Freigaben, ausführbare
 * Regeln, laufende Sessions und Aufträge, Rollen und Tickets einer Arbeitsvorlage, dazu `page`: Eine Kopie gehört zu keiner Seite. Spätere Tickets, die solche Felder anlegen (etwa
 * whiteboard-canvas/16, 17, 31), tragen ihren Schlüssel hier ein.
 */
const NOT_CARRIED: ReadonlySet<string> = new Set([
  'outputs',
  'approvals',
  'permissions',
  'rules',
  'sessions',
  'jobs',
  'chat',
  'inbox',
  'assignment',
  'roles',
  'tickets',
  'page'
])

/** Was im Ziel zulässig ist. */
export interface ReferencePolicy {
  /** Der Pfad eines Dateiknotens im Ziel, umgerechnet auf dieselbe Quelle; `undefined`: nicht erreichbar oder nicht zulässig. */
  file(path: string): string | undefined
  /** Ob ein Link bleibt. */
  link(url: string): boolean
}

/** Das Ergebnis: das neue Board und die IDs der Knoten, die ihren Bezug verloren: neutrale Platzhalter und Gruppen ohne ihr Hintergrundbild. */
interface CarriedBoard {
  doc: CanvasDoc
  neutral: string[]
}

/** Lässt nur Links ins Web zu; `file:` und andere Schemas zeigen auf den Rechner des Ursprungs. */
export const isWebLink = (url: string): boolean => /^https?:\/\/[^\s/]/i.test(url.trim())

/** Teile eines Pfads, die privat sind: Git, Umgebungsvariablen, lokale Einstellungen. */
const privatePart = (part: string): boolean => {
  const name = part.toLowerCase()
  return name === '.git' || name === '.env' || name.startsWith('.env.') || /\.local(\.|$)/.test(name)
}

/** Ordner der Umgebung, die Git ignoriert, weil sie nur dieser Person gehören: die Unterhaltungen der Inbox. */
const PRIVATE_FOLDERS: readonly string[] = ['.minimap/chats']

/** Ob die Teile eines Pfads zu einem privaten Ordner oder unter ihn führen, ohne Unterschied der Groß- und Kleinschreibung. */
function inPrivateFolder(parts: readonly string[]): boolean {
  const path = `${parts.join('/')}/`.toLowerCase()
  return PRIVATE_FOLDERS.some((folder) => path.startsWith(`${folder}/`))
}

/**
 * Ob ein Pfad im Knoten nur relativ und nicht privat ist: kein absoluter Pfad, kein Profil- oder
 * Laufwerkspfad, kein `..`, keine Datei wie `.env` oder `*.local.json`, nichts unter `.minimap/chats/`.
 */
export function isSharablePath(path: string): boolean {
  const plain = path.trim().replace(/\\/g, '/')
  if (!plain || plain.startsWith('/') || plain.startsWith('~') || /^[a-z][a-z0-9+.-]*:/i.test(plain)) return false
  const parts = plain.split('/').filter((part) => part && part !== '.')
  return parts.length > 0 && !parts.includes('..') && !parts.some(privatePart) && !inPrivateFolder(parts)
}

/** Der Pfad, den ein Knoten auf eine Datei hält: Dateiknoten `file`, Gruppe ihr Hintergrundbild. */
function pathOf(node: CanvasNode): string | undefined {
  if (node.type === 'file') return typeof node.file === 'string' ? node.file : undefined
  return node.type === 'group' && typeof node.background === 'string' ? node.background : undefined
}

/** Die Pfade aller Dateiknoten und Gruppenhintergründe, damit der Aufrufer prüft, welche das Ziel erreicht. */
export const fileReferences = (doc: CanvasDoc): string[] => [
  ...new Set(doc.nodes.flatMap((node) => pathOf(node) ?? []))
]

/** `minimap` ohne die Schlüssel, die nicht mitgehen, und ohne `ref`, wenn `ref` fällt; leer fällt es ganz weg. */
function carriedExtension(value: unknown, dropRef: boolean): Record<string, unknown> | undefined {
  if (!isRecord(value)) return undefined
  const kept = Object.entries(value).filter(([key]) => !NOT_CARRIED.has(key) && !(dropRef && key === 'ref'))
  return kept.length > 0 ? Object.fromEntries(kept) : undefined
}

function withExtension<T extends Record<string, unknown>>(item: T, dropRef = false): T {
  if (!('minimap' in item)) return item
  const next: Record<string, unknown> = { ...item }
  const extension = carriedExtension(item['minimap'], dropRef)
  if (extension) next['minimap'] = extension
  else delete next['minimap']
  return next as T
}

/** Der neutrale Platzhalter an der Stelle des Knotens. */
function placeholder(node: CanvasNode): CanvasNode {
  const kept = withExtension(node, true)
  const extension = kept['minimap']
  return {
    id: node.id,
    type: 'text',
    text: '',
    x: node.x,
    y: node.y,
    width: node.width,
    height: node.height,
    ...(node.color !== undefined ? { color: node.color } : {}),
    ...(node.zIndex !== undefined ? { zIndex: node.zIndex } : {}),
    ...(node.styleAttributes !== undefined ? { styleAttributes: node.styleAttributes } : {}),
    ...(extension !== undefined ? { minimap: extension } : {})
  }
}

/** Eine Gruppe ohne Hintergrundbild, das das Ziel nicht erreicht; sonst mit umgerechnetem Pfad. */
function carriedGroup(node: CanvasNode, policy: ReferencePolicy): CanvasNode {
  const background = typeof node.background === 'string' ? policy.file(node.background) : undefined
  if (background !== undefined) return { ...node, background }
  const next: CanvasNode = { ...node }
  delete next.background
  delete next.backgroundStyle
  return next
}

/**
 * Der Knoten im Ziel, oder `undefined`, wenn er ein Platzhalter wird. `minimap.ref` bleibt nur als
 * erkanntes Ticket an einem Dateiknoten, der bleibt; jeder andere Bezug fällt weg.
 */
function carriedNode(node: CanvasNode, policy: ReferencePolicy): CanvasNode | undefined {
  const ref = sourceRefOf(node)
  if (ref?.kind === 'session') return undefined
  if (node.type === 'file') {
    const file = typeof node.file === 'string' ? policy.file(node.file) : undefined
    return file === undefined ? undefined : withExtension({ ...node, file }, ref?.kind !== 'ticket')
  }
  if (node.type === 'link')
    return typeof node.url === 'string' && policy.link(node.url) ? withExtension(node, true) : undefined
  if (node.type === 'group') return withExtension(carriedGroup(node, policy), true)
  return withExtension(node, true)
}

/** Das Board für das Ziel: zulässige Bezüge bleiben (umgerechnet), die anderen werden neutrale Platzhalter. */
export function carryReferences(doc: CanvasDoc, policy: ReferencePolicy): CarriedBoard {
  const neutral: string[] = []
  const nodes = doc.nodes.map((node) => {
    const carried = carriedNode(node, policy)
    if (!carried || (pathOf(node) !== undefined && pathOf(carried) === undefined)) neutral.push(node.id)
    return carried ?? placeholder(node)
  })
  const edges = doc.edges.map((edge): CanvasEdge => withExtension(edge))
  const next: CanvasDoc = { ...doc, nodes, edges }
  if (isRecord(doc.metadata)) {
    next.metadata = withExtension(doc.metadata)
  }
  return { doc: next, neutral }
}

/** Eine Politik ohne jeden Projektbezug (Austausch zwischen Projekten): nur Links ins Web bleiben. */
export const NEUTRAL_POLICY: ReferencePolicy = { file: () => undefined, link: isWebLink }
