/**
 * Die Anordnung der Felder im Hauptbereich (app-rahmen/46, Plan
 * `.scratch/app-rahmen/specs/felder.md`, Begriffe **Feld** und **Anordnung** in
 * `GLOSSARY.md`): ein Baum. Ein Blatt ist ein Feld mit fester ID, ein innerer
 * Knoten eine Teilung mit Richtung, Kindern und deren Anteilen in Prozent.
 *
 * Reine Logik ohne Vue. Jede Funktion liefert eine neue Anordnung; gibt es
 * nichts zu tun, dieselbe (dasselbe Objekt). IDs neuer Felder vergibt der
 * Aufrufer (`stores/view.ts`), nie dieses Modul.
 */
import type { PaneId } from '../../../shared/pane'
import type { SessionId } from '../../../shared/brands'

/**
 * Was ein Feld zeigt. `reading`: eine Session als Leseansicht statt als Terminal.
 * `shell`: die Nummer einer Shell dieses Fensters (terminal/42); sie lebt so
 * lange wie das Fenster, über ein Neuladen hinweg (terminal/48). Gemerkt wird
 * sie fürs Neuladen; nach einem Neustart fällt ihr Feld weg (`layout-memory.ts`).
 * `ticketCopy`: die Kopie eines Tickets in einem Worktree, nur zum Lesen
 * (worktree-management/23). `path` ist der Pfad des Tickets relativ zur
 * Umgebung, `worktree` nur für den Titel; welche Datei gilt, bestimmt der
 * Hauptprozess. Keine Datei der Umgebung: Gemerkt wird sie nicht.
 * `worktreeFile`: eine Datei eines Worktrees neben dem Ordner, nur zum Lesen
 * (worktree-management/16), etwa Programmcode, den das Programm des Systems nie
 * öffnet; `path` relativ zum Worktree `worktree`. Gemerkt wird sie auch nicht.
 */
export type Content =
  | { kind: 'file'; path: string }
  | { kind: 'session'; id: SessionId; reading: boolean }
  | { kind: 'shell'; shell: string }
  | { kind: 'ticketCopy'; path: string; worktree: string }
  | { kind: 'worktreeFile'; path: string; worktree: string }

/** Ein Feld. Ohne `content` ist es leer. */
export interface Pane {
  kind: 'pane'
  id: PaneId
  content?: Content
  /** Die gemerkte Belegung eines freien Feldes, deren Ressource gerade fehlt. */
  unresolved?: Content
  locked?: true
}

/** `row`: Kinder nebeneinander, `column`: untereinander. */
export type Direction = 'row' | 'column'

/** Eine Teilung: zwei oder mehr Kinder, ihre Anteile ergeben zusammen 100. */
interface Split {
  kind: 'split'
  direction: Direction
  children: LayoutNode[]
  shares: number[]
}

export type LayoutNode = Pane | Split

/** Die Anordnung: der Baum und das aktive Feld, das die Tastatur bekommt. */
export interface Layout {
  root: LayoutNode
  active: PaneId
  /** Auch ohne feste Aufteilung hat eine benannte Ansicht dauerhafte Plätze. */
  durable?: true
  /** Die Anzahl der Plätze ändert sich nur durch bewusstes Schließen. */
  fixed?: true
}

/** Eine Seite eines Feldes: Dort entsteht beim Teilen das neue Feld, dorthin sucht `neighbour`. */
export type Edge = 'left' | 'right' | 'top' | 'bottom'

/** Der Weg zu einem Knoten: je Ebene die Stelle unter den Kindern, `[]` ist die Wurzel. */
export type NodePath = readonly number[]

/**
 * Die Mindestgröße eines Feldes in Pixeln (app-rahmen/38). Die Zahl der Felder
 * ist nicht begrenzt: Reicht der Platz nicht, wird die Anordnung größer, und
 * der Hauptbereich rollt (`split-view.ts`).
 */
const MIN_PANE = { width: 240, height: 160 } as const

const directionOf = (edge: Edge): Direction => (edge === 'left' || edge === 'right' ? 'row' : 'column')
const comesFirst = (edge: Edge): boolean => edge === 'left' || edge === 'top'

function paneOf(id: PaneId, content: Content | undefined, locked = false): Pane {
  return { kind: 'pane', id, ...(content && { content }), ...(locked && { locked: true }) }
}

/** Eine Anordnung mit einem Feld: das Vollbild. */
export function single(id: PaneId, content?: Content, locked = false): Layout {
  return { root: paneOf(id, content, locked), active: id }
}

function leaves(node: LayoutNode): Pane[] {
  return node.kind === 'pane' ? [node] : node.children.flatMap(leaves)
}

/** Alle Felder, wie man sie liest: von links nach rechts, von oben nach unten. */
export function panes(layout: Layout): Pane[] {
  return leaves(layout.root)
}

export function paneById(layout: Layout, id: PaneId): Pane | undefined {
  return panes(layout).find((pane) => pane.id === id)
}

/** Das Feld, dessen Inhalt `match` erfüllt. Leere Felder zählen nicht. */
export function findPane(layout: Layout, match: (content: Content) => boolean): Pane | undefined {
  return panes(layout).find((pane) => pane.content !== undefined && match(pane.content))
}

/** Das Feld mit der Session, als Terminal oder als Leseansicht. */
export function paneOfSession(layout: Layout, sessionId: SessionId): Pane | undefined {
  return findPane(layout, (content) => content.kind === 'session' && content.id === sessionId)
}

/** Das Feld mit der Shell. */
export function paneOfShell(layout: Layout, shellId: string): Pane | undefined {
  return findPane(layout, (content) => content.kind === 'shell' && content.shell === shellId)
}

/** Das Feld mit der Kopie des Tickets `path` aus dem Worktree `worktree`. */
export function paneOfTicketCopy(layout: Layout, path: string, worktree: string): Pane | undefined {
  return findPane(
    layout,
    (content) => content.kind === 'ticketCopy' && content.path === path && content.worktree === worktree
  )
}

/** Das Feld mit der Datei `path` des Worktrees `worktree` (worktree-management/16). */
export function paneOfWorktreeFile(layout: Layout, path: string, worktree: string): Pane | undefined {
  return findPane(
    layout,
    (content) => content.kind === 'worktreeFile' && content.path === path && content.worktree === worktree
  )
}

/**
 * Das Feld, in dem `content` schon steht: dieselbe Datei, dieselbe Shell, dieselbe
 * Worktree-Datei oder dieselbe Session, als Terminal oder Leseansicht. Jede steht
 * in höchstens einem Feld (app-rahmen/39, terminal/42).
 */
export function paneShowing(layout: Layout, content: Content): Pane | undefined {
  if (content.kind === 'file') return paneOfFile(layout, content.path)
  if (content.kind === 'shell') return paneOfShell(layout, content.shell)
  if (content.kind === 'ticketCopy') return paneOfTicketCopy(layout, content.path, content.worktree)
  if (content.kind === 'worktreeFile') return paneOfWorktreeFile(layout, content.path, content.worktree)
  return paneOfSession(layout, content.id)
}

/** Das Feld mit der Datei, relativ zur Umgebung. */
export function paneOfFile(layout: Layout, path: string): Pane | undefined {
  return findPane(layout, (content) => content.kind === 'file' && content.path === path)
}

const contains = (node: LayoutNode, id: PaneId): boolean => leaves(node).some((pane) => pane.id === id)

/** Ersetzt jedes Feld, für das `change` etwas anderes liefert; sonst bleibt der Knoten derselbe. */
function mapPanes(node: LayoutNode, change: (pane: Pane) => Pane): LayoutNode {
  if (node.kind === 'pane') return change(node)
  const children = node.children.map((child) => mapPanes(child, change))
  return children.every((child, at) => child === node.children[at]) ? node : { ...node, children }
}

function withRoot(layout: Layout, root: LayoutNode): Layout {
  return root === layout.root ? layout : { ...layout, root }
}

/** Ob zwei Felder dasselbe zeigen; zwei leere auch. */
export const sameContent = (a: Content | undefined, b: Content | undefined): boolean =>
  JSON.stringify(a) === JSON.stringify(b)

/** Das Feld zeigt `content`, ohne `content` ist es leer. */
export function replace(layout: Layout, id: PaneId, content: Content | undefined): Layout {
  return withRoot(
    layout,
    mapPanes(layout.root, (pane) =>
      pane.id === id && (pane.unresolved || !sameContent(pane.content, content))
        ? paneOf(id, content, pane.locked)
        : pane
    )
  )
}

/** Die Ressource fehlt; ihr Platz und die gemerkte Belegung bleiben erhalten. */
export function withoutResolvedContent(layout: Layout, id: PaneId): Layout {
  return withRoot(
    layout,
    mapPanes(layout.root, (pane) => {
      if (pane.id !== id || !pane.content) return pane
      return { kind: 'pane', id, unresolved: pane.content }
    })
  )
}

export function setPaneLocked(layout: Layout, id: PaneId, locked: boolean): Layout {
  return withRoot(
    layout,
    mapPanes(layout.root, (pane) => {
      if (pane.id !== id || !!pane.locked === locked) return pane
      const { locked: _previous, ...rest } = pane
      return { ...rest, ...(locked && { locked: true }) }
    })
  )
}

/** Das Feld wird aktiv. Ein unbekanntes Feld ändert nichts. */
export function activate(layout: Layout, id: PaneId): Layout {
  return layout.active === id || !paneById(layout, id) ? layout : { ...layout, active: id }
}

/** Bringt ein bereits montiertes Feld in eine vorhandene Position. */
export function placePane(layout: Layout, id: PaneId, pane: Pane): Layout {
  const next = withRoot(
    layout,
    mapPanes(layout.root, (slot) => (slot.id === id ? pane : slot))
  )
  return next !== layout && layout.active === id ? { ...next, active: pane.id } : next
}

/**
 * Die Session hat eine neue ID bekommen (`/clear`, `/bg`): Jedes Feld mit ihr
 * zeigt sie unter der neuen ID weiter, als Terminal oder Leseansicht wie vorher.
 */
export function followSession(layout: Layout, from: SessionId, to: SessionId): Layout {
  return withRoot(
    layout,
    mapPanes(layout.root, (pane) =>
      pane.content?.kind === 'session' && pane.content.id === from
        ? paneOf(pane.id, { ...pane.content, id: to }, pane.locked)
        : pane
    )
  )
}

/** `added` neben `target` an der Seite `edge`; die beiden teilen sich dessen Platz je zur Hälfte. */
function insert(node: LayoutNode, target: PaneId, edge: Edge, added: Pane): LayoutNode {
  const pair = (one: LayoutNode): LayoutNode[] => (comesFirst(edge) ? [added, one] : [one, added])
  if (node.kind === 'pane') {
    return node.id === target
      ? { kind: 'split', direction: directionOf(edge), children: pair(node), shares: [50, 50] }
      : node
  }
  const at = node.children.findIndex((child) => contains(child, target))
  const child = node.children[at]
  if (!child) return node
  if (child.kind === 'pane' && node.direction === directionOf(edge)) {
    const half = node.shares[at]! / 2
    return {
      ...node,
      children: node.children.toSpliced(at, 1, ...pair(child)),
      shares: node.shares.toSpliced(at, 1, half, half)
    }
  }
  return { ...node, children: node.children.with(at, insert(child, target, edge, added)) }
}

/**
 * Teilt das Feld `target`: An der Seite `edge` entsteht das Feld `id` mit
 * `content` (ohne: leer) und wird aktiv. Liegt `target` schon in einer Teilung
 * derselben Richtung, kommt das neue Feld dort dazu.
 */
export function split(layout: Layout, target: PaneId, edge: Edge, id: PaneId, content?: Content): Layout {
  if (!paneById(layout, target) || paneById(layout, id)) return layout
  return { ...layout, root: insert(layout.root, target, edge, paneOf(id, content)), active: id }
}

/**
 * Der äußere Rand des Hauptbereichs: An der Seite `edge` entsteht das Feld `id`
 * als Spalte über die ganze Höhe (links, rechts) oder als Zeile über die ganze
 * Breite (oben, unten) und wird aktiv. Ist die Wurzel schon in dieser Richtung
 * geteilt, bekommt es einen gleichen Anteil (bei drei Spalten ein Viertel), und
 * die übrigen werden anteilig kleiner; sonst je die Hälfte.
 */
export function insertRoot(layout: Layout, edge: Edge, id: PaneId, content?: Content): Layout {
  if (paneById(layout, id)) return layout
  const added = paneOf(id, content)
  const { root } = layout
  const direction = directionOf(edge)
  if (root.kind === 'split' && root.direction === direction) {
    const share = 100 / (root.children.length + 1)
    const rest = root.shares.map((part) => (part * (100 - share)) / 100)
    const first = comesFirst(edge)
    return {
      ...layout,
      root: {
        ...root,
        children: first ? [added, ...root.children] : [...root.children, added],
        shares: first ? [share, ...rest] : [...rest, share]
      },
      active: id
    }
  }
  const children = comesFirst(edge) ? [added, root] : [root, added]
  return { ...layout, root: { kind: 'split', direction, children, shares: [50, 50] }, active: id }
}

/**
 * Die kleinste Breite (`row`) oder Höhe (`column`) eines Teilbaums in Pixeln:
 * Nebeneinander addieren sich die Felder, quer dazu zählt das größte.
 */
export function minSize(node: LayoutNode, direction: Direction): number {
  if (node.kind === 'pane') return direction === 'row' ? MIN_PANE.width : MIN_PANE.height
  const sizes = node.children.map((child) => minSize(child, direction))
  return node.direction === direction ? sizes.reduce((sum, size) => sum + size, 0) : Math.max(...sizes)
}

/** Ein Kind mit derselben Richtung wie seine Teilung geht in ihr auf, mit anteiligen Anteilen. */
function flatten(node: Split): Split {
  const children: LayoutNode[] = []
  const shares: number[] = []
  node.children.forEach((child, at) => {
    const share = node.shares[at]!
    if (child.kind === 'split' && child.direction === node.direction) {
      children.push(...child.children)
      shares.push(...child.shares.map((part) => (part * share) / 100))
    } else {
      children.push(child)
      shares.push(share)
    }
  })
  return { ...node, children, shares }
}

/** Ohne das Feld `id`. Sein Anteil geht an den Nachbarn davor, am Anfang an den danach. */
function remove(node: LayoutNode, id: PaneId): LayoutNode | undefined {
  if (node.kind === 'pane') return node.id === id ? undefined : node
  const at = node.children.findIndex((child) => contains(child, id))
  if (at < 0) return node
  const kept = remove(node.children[at]!, id)
  if (kept) return flatten({ ...node, children: node.children.with(at, kept) })
  const heir = at > 0 ? at - 1 : 1
  const shares = node.shares.with(heir, node.shares[heir]! + node.shares[at]!).toSpliced(at, 1)
  const children = node.children.toSpliced(at, 1)
  return children.length === 1 ? children[0] : { ...node, children, shares }
}

/**
 * Schließt das Feld. Sein Platz geht an den Nachbarn im selben Teilungsstrang;
 * eine Teilung mit nur einem Kind löst sich auf. War es aktiv, wird das Feld
 * davor aktiv, am Anfang das danach. Beim letzten Feld bleibt keine Anordnung
 * (`undefined`).
 */
export function close(layout: Layout, id: PaneId): Layout | undefined {
  const order = panes(layout)
  const at = order.findIndex((pane) => pane.id === id)
  if (at < 0) return layout
  const root = remove(layout.root, id)
  if (!root) return undefined
  const active = layout.active === id ? order[at > 0 ? at - 1 : 1]!.id : layout.active
  return { ...layout, root, active }
}

/** Die Gestalt mit den IDs der Felder, ohne Anteile und Inhalte: ob eine Anordnung dieselben Felder an denselben Stellen hat. */
function arrangementOf(node: LayoutNode): string {
  return node.kind === 'pane' ? node.id : `${node.direction}(${node.children.map(arrangementOf).join(',')})`
}

/**
 * Verschiebt das Feld `id` (app-rahmen/40): Es verlässt seinen Platz wie beim
 * Schließen (der Nachbar bekommt ihn) und teilt das Feld `target` an der Seite
 * `edge`, oder es wird mit `target` = `'root'` zur Spalte oder Zeile am äußeren
 * Rand. Es bleibt dasselbe Feld, mit derselben ID und demselben Inhalt, und
 * wird aktiv. `target` kann auch die Teilung sein, aus der es kommt. Ein Feld
 * auf sich selbst, ein unbekanntes Feld, das einzige Feld und ein Ziel, an dem
 * es ohnehin liegt, ändern nichts (dieselbe Anordnung).
 */
export function move(layout: Layout, id: PaneId, target: PaneId | 'root', edge: Edge): Layout {
  const pane = paneById(layout, id)
  if (!pane || target === id || (target !== 'root' && !paneById(layout, target))) return layout
  const rest = close(layout, id)
  if (!rest) return layout
  const moved =
    target === 'root' ? insertRoot(rest, edge, id, pane.content) : split(rest, target, edge, id, pane.content)
  if (arrangementOf(moved.root) === arrangementOf(layout.root)) return layout
  return withRoot(
    moved,
    mapPanes(moved.root, (entry) => (entry.id === id ? pane : entry))
  )
}

/** Ein Rechteck im Hauptbereich, in Pixeln oder in relativen Anteilen. */
interface Rect {
  x: number
  y: number
  width: number
  height: number
}

function place(node: LayoutNode, rect: Rect, out: Map<PaneId, Rect>): void {
  if (node.kind === 'pane') {
    out.set(node.id, rect)
    return
  }
  let offset = 0
  node.children.forEach((child, at) => {
    const part = node.shares[at]! / 100
    const sub =
      node.direction === 'row'
        ? { ...rect, x: rect.x + offset * rect.width, width: part * rect.width }
        : { ...rect, y: rect.y + offset * rect.height, height: part * rect.height }
    offset += part
    place(child, sub, out)
  })
}

const EPSILON = 1e-6

/** Wie lang `other` an der Seite `edge` von `from` anliegt; 0, wenn es dort nicht liegt. */
function contact(from: Rect, other: Rect, edge: Edge): number {
  const touches = {
    left: other.x + other.width - from.x,
    right: from.x + from.width - other.x,
    top: other.y + other.height - from.y,
    bottom: from.y + from.height - other.y
  }[edge]
  if (Math.abs(touches) > EPSILON) return 0
  return directionOf(edge) === 'row'
    ? Math.min(from.y + from.height, other.y + other.height) - Math.max(from.y, other.y)
    : Math.min(from.x + from.width, other.x + other.width) - Math.max(from.x, other.x)
}

function relativeRects(root: LayoutNode): Map<PaneId, Rect> {
  const rects = new Map<PaneId, Rect>()
  place(root, { x: 0, y: 0, width: 1, height: 1 }, rects)
  return rects
}

/** Das Feld, das an der Seite `edge` des Feldes `id` am längsten anliegt, oder keins. */
export function neighbour(
  layout: Layout,
  id: PaneId,
  edge: Edge,
  measured?: ReadonlyMap<PaneId, Rect>
): PaneId | undefined {
  const rects = measured ?? relativeRects(layout.root)
  const from = rects.get(id)
  if (!from) return undefined
  let best: PaneId | undefined
  let longest = EPSILON
  for (const [other, rect] of rects) {
    const length = other === id ? 0 : contact(from, rect, edge)
    if (length > longest) {
      best = other
      longest = length
    }
  }
  return best
}

function nodeAt(node: LayoutNode, path: NodePath): LayoutNode | undefined {
  const [first, ...rest] = path
  if (first === undefined) return node
  const child = node.kind === 'split' ? node.children[first] : undefined
  return child && nodeAt(child, rest)
}

function changeAt(node: LayoutNode, path: NodePath, change: (split: Split) => Split): LayoutNode {
  if (node.kind === 'pane') return node
  const [first, ...rest] = path
  if (first === undefined) return change(node)
  const child = node.children[first]
  return child ? { ...node, children: node.children.with(first, changeAt(child, rest, change)) } : node
}

const clamp = (value: number, low: number, high: number): number => Math.min(high, Math.max(low, value))

/**
 * Der Teiler `index` der Teilung unter `path` (zwischen den Kindern `index` und
 * `index + 1`) steht jetzt bei `position` Prozent ihrer Größe, vom Anfang
 * gemessen. Er verschiebt nur seine beiden Nachbarn und bleibt an der Grenze
 * stehen: Kein Kind wird kleiner als `min` Prozent der Teilung (eine Zahl oder
 * je Kind, etwa aus `minSize`). Passen beide Grenzen nicht, bleibt er, wo er ist.
 */
export function setShare(
  layout: Layout,
  path: NodePath,
  index: number,
  position: number,
  min: number | ((node: LayoutNode) => number) = 0
): Layout {
  const node = nodeAt(layout.root, path)
  if (node?.kind !== 'split' || index < 0 || index + 1 >= node.children.length) return layout
  const least = (child: LayoutNode): number => (typeof min === 'number' ? min : min(child))
  const start = node.shares.slice(0, index).reduce((sum, share) => sum + share, 0)
  const both = node.shares[index]! + node.shares[index + 1]!
  const low = start + least(node.children[index]!)
  const high = start + both - least(node.children[index + 1]!)
  if (low > high) return layout
  const first = clamp(position, low, high) - start
  if (first === node.shares[index]) return layout
  const shares = node.shares.with(index, first).with(index + 1, both - first)
  return withRoot(
    layout,
    changeAt(layout.root, path, (at) => ({ ...at, shares }))
  )
}

/**
 * Die Teilung unter `path` bekommt die Anteile `shares` (je Kind, zusammen 100),
 * etwa die gemessenen Größen, bevor ein Teiler gezogen wird. Passen sie nicht
 * zu ihren Kindern, bleibt alles.
 */
export function setShares(layout: Layout, path: NodePath, shares: readonly number[]): Layout {
  const node = nodeAt(layout.root, path)
  if (node?.kind !== 'split' || shares.length !== node.children.length) return layout
  if (shares.every((share, at) => share === node.shares[at])) return layout
  return withRoot(
    layout,
    changeAt(layout.root, path, (at) => ({ ...at, shares: [...shares] }))
  )
}

function shapeOf(node: LayoutNode): string {
  return node.kind === 'pane' ? 'pane' : `${node.direction}(${node.children.map(shapeOf).join(',')})`
}

/** Dieselben Teilungen mit denselben Richtungen und Kinderzahlen, gleich, was die Felder zeigen. */
export function sameShape(a: Layout, b: Layout): boolean {
  return shapeOf(a.root) === shapeOf(b.root)
}

function copyShares(node: LayoutNode, from: LayoutNode): LayoutNode {
  if (node.kind === 'pane' || from.kind === 'pane') return node
  return {
    ...node,
    shares: [...from.shares],
    children: node.children.map((child, at) => copyShares(child, from.children[at]!))
  }
}

/** `layout` mit den Anteilen von `from`. Beide haben dieselbe Gestalt (`sameShape`), sonst bleibt `layout`. */
export function withSharesOf(layout: Layout, from: Layout): Layout {
  return sameShape(layout, from) ? { ...layout, root: copyShares(layout.root, from.root) } : layout
}

function even(node: LayoutNode): LayoutNode {
  if (node.kind === 'pane') return node
  return { ...node, shares: node.children.map(() => 100 / node.children.length), children: node.children.map(even) }
}

/** Jede Teilung mit gleichen Anteilen: so, wie eine neue Teilung beginnt. */
export function evenShares(layout: Layout): Layout {
  return { ...layout, root: even(layout.root) }
}

function sketch(node: LayoutNode): unknown {
  return node.kind === 'pane'
    ? (node.content ?? null)
    : { direction: node.direction, children: node.children.map(sketch) }
}

/**
 * Ein Schlüssel, der zwei Anordnungen gleich nennt, wenn sie dieselben Inhalte
 * in denselben Teilungen zeigen und dasselbe Feld aktiv ist: ohne IDs und
 * Anteile (Verlauf, `view-history.ts`).
 */
export function layoutKey(layout: Layout): string {
  const active = panes(layout).findIndex((pane) => pane.id === layout.active)
  return JSON.stringify({ tree: sketch(layout.root), active, fixed: layout.fixed })
}

/**
 * Ein Schlüssel nur für den Aufbau: dieselben Inhalte in denselben Teilungen,
 * gleich, welches Feld aktiv ist (Einträge im Verlauf, app-rahmen/44).
 */
export function structureKey(layout: Layout): string {
  return JSON.stringify({ tree: sketch(layout.root), fixed: layout.fixed })
}

/** Dasselbe in einem Feld: dieselbe Datei, Shell oder Session, diese als Terminal oder Leseansicht. */
function sameThing(a: Content, b: Content): boolean {
  if (a.kind === 'session') return b.kind === 'session' && a.id === b.id
  return sameContent(a, b)
}

/**
 * `layout` mit den IDs der Felder von `current` (app-rahmen/44): Ein Feld, dessen
 * Inhalt schon in `current` steht, bekommt dessen ID und bleibt so dieselbe
 * Ansicht, samt ungespeicherten Änderungen. Jedes andere bekommt eine neue
 * von `fresh`, denn seine alte ID kann inzwischen ein Feld mit anderem Inhalt
 * tragen. Das aktive Feld bleibt dasselbe.
 */
export function adoptIds(layout: Layout, current: Layout | undefined, fresh: () => PaneId): Layout {
  const known = current ? panes(current) : []
  let active = layout.active
  const root = mapPanes(layout.root, (pane) => {
    const content = pane.content
    const same = content && known.find((one) => one.content && sameThing(one.content, content))
    const id = same ? same.id : fresh()
    const locked = same ? same.locked : pane.locked
    if (pane.id === layout.active) active = id
    if (id === pane.id && locked === pane.locked) return pane
    const { locked: _previous, ...rest } = pane
    return { ...rest, id, ...(locked && { locked }) }
  })
  return { ...layout, root, active }
}

/**
 * Die Felder von `before`, deren Inhalt in `after` nicht mehr steht: Sie
 * verlassen ihr Feld, wenn `after` mit `adoptIds` an ihre Stelle tritt. Leere
 * Felder gehen immer; sie haben nichts zu verlieren.
 */
export function leavingPanes(before: Layout | undefined, after: Layout): PaneId[] {
  if (!before) return []
  const kept = panes(after).flatMap(({ content }) => content ?? [])
  return panes(before)
    .filter(({ content }) => !content || !kept.some((one) => sameThing(one, content)))
    .map(({ id }) => id)
}
