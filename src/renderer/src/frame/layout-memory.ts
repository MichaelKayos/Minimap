/**
 * Die Anordnung merken und wieder laden (app-rahmen/43, Plan
 * `.scratch/app-rahmen/specs/felder.md`, „Merken je Umgebung“). Reine Logik ohne
 * Vue: `toStored` macht aus einer Anordnung, was in `layouts.json` steht (ohne
 * leere Felder, ohne IDs, das aktive Feld als Stelle; Shells mit ihrer Nummer,
 * damit ihr Feld das Neuladen übersteht, terminal/48); `fromStored` baut daraus
 * wieder eine, mit neuen IDs. `refresh` bringt die Inhalte auf den Stand von
 * heute: Was es nicht mehr gibt, fällt weg, und die Nachbarn bekommen den Platz.
 */
import {
  isDurable,
  type StoredContent,
  type StoredLayout,
  type StoredNode
} from '../../../shared/contract/stored-layout'
import { paneIdOf } from '../../../shared/pane'
import { sessionByAnyId, type Session } from '../../../shared/session'
import {
  close,
  panes,
  replace,
  sameContent,
  withoutResolvedContent,
  type Content,
  type Layout,
  type LayoutNode
} from './layout'

/** Wie ein Inhalt heute aufgeht; `undefined`: Es gibt ihn nicht mehr, sein Feld fällt weg. */
export type Resolve = (content: Content) => Content | undefined

/**
 * Was gemerkt wird: alles außer leeren Feldern, Worktree-Kopien, Dateien eines
 * Worktrees (keine Datei der Umgebung) und Diffs (git/06, worktree-management/30).
 */
export const storable = (content: Content | undefined): content is StoredContent =>
  content !== undefined &&
  content.kind !== 'ticketCopy' &&
  content.kind !== 'worktreeFile' &&
  content.kind !== 'gitDiff' &&
  content.kind !== 'worktreeDiff' &&
  content.kind !== 'gitRemoteBranches' &&
  content.kind !== 'workflowRun'

function storeNode(node: LayoutNode, geometry: boolean): StoredNode {
  if (node.kind === 'pane') {
    const shown = node.content ?? node.unresolved
    const content = !geometry && storable(shown) ? shown : undefined
    const locked = !geometry && node.locked
    return { kind: 'pane', ...(content && { content }), ...(locked && { locked: true }) }
  }
  return {
    kind: 'split',
    direction: node.direction,
    children: node.children.map((child) => storeNode(child, geometry)),
    shares: [...node.shares]
  }
}

/** Die Anordnung, wie sie gemerkt wird: ohne leere Felder. Bleibt keins, gibt es nichts zu merken. */
export function toStored(layout: Layout, durable = !!layout.durable): StoredLayout | undefined {
  if (durable) return serialize(layout, false)
  let kept: Layout | undefined = layout
  for (const pane of panes(layout)) if (kept && !storable(pane.content)) kept = close(kept, pane.id)
  return kept && serialize(kept, false)
}

/** Eine Vorlage speichert den Baum mit leeren, dauerhaften Plätzen und ohne Sperren. */
export function workspaceGeometry(layout: Layout): StoredLayout {
  return { ...serialize(layout, true), durable: true }
}

function serialize(layout: Layout, geometry: boolean): StoredLayout {
  return {
    root: storeNode(layout.root, geometry),
    active: Math.max(
      0,
      panes(layout).findIndex(({ id }) => id === layout.active)
    )
  }
}

/** Anteile, die zusammen 100 ergeben; ohne brauchbare gleich verteilt. */
function normalized(shares: readonly number[]): number[] {
  const sum = shares.reduce((total, share) => total + share, 0)
  return sum > 0 ? shares.map((share) => (share * 100) / sum) : shares.map(() => 100 / shares.length)
}

/**
 * Jedes Feld zeigt, was `resolve` aus seinem Inhalt macht. Ein Feld, für das
 * nichts bleibt, schließt; ebenso eins, dessen Inhalt schon ein Feld davor zeigt
 * (etwa die alte und die neue ID derselben Session). Leere Felder bleiben.
 * Bleibt kein Feld, gibt es keine Anordnung.
 */
export function refresh(layout: Layout, resolve: Resolve): Layout | undefined {
  let now: Layout | undefined = layout
  const seen: Content[] = []
  for (const pane of panes(layout)) {
    if (!now || !pane.content) continue
    const today = resolve(pane.content)
    if (
      !today ||
      seen.some(
        (one) => sameContent(one, today) || (one.kind === 'session' && today.kind === 'session' && one.id === today.id)
      )
    ) {
      now = now.durable ? withoutResolvedContent(now, pane.id) : close(now, pane.id)
      continue
    }
    seen.push(today)
    now = replace(now, pane.id, today)
  }
  return now
}

/**
 * Die gemerkte Anordnung mit neuen IDs ab `p<firstId>`, auf dem Stand von heute
 * (`refresh`). Das aktive Feld ist das an der gemerkten Stelle; fällt es weg,
 * wird ein Nachbar aktiv wie beim Schließen.
 */
export function fromStored(
  stored: StoredLayout,
  firstId: number,
  resolve: Resolve,
  durable = false
): Layout | undefined {
  let next = firstId
  const build = (node: StoredNode): LayoutNode =>
    node.kind === 'pane'
      ? {
          kind: 'pane',
          id: paneIdOf(next++),
          ...(node.content && { content: node.content }),
          ...(node.locked && { locked: true })
        }
      : {
          kind: 'split',
          direction: node.direction,
          children: node.children.map(build),
          shares: normalized(node.shares)
        }
  const root = build(stored.root)
  const order = panes({ root, active: paneIdOf(firstId) })
  return refresh(
    {
      root,
      active: (order[stored.active] ?? order[0]!).id,
      ...((durable || isDurable(stored)) && { durable: true })
    },
    resolve
  )
}

/** Wie viele IDs eine gemerkte Anordnung braucht. */
export function storedPaneCount(stored: StoredLayout): number {
  const count = (node: StoredNode): number =>
    node.kind === 'pane' ? 1 : node.children.reduce((sum, child) => sum + count(child), 0)
  return count(stored.root)
}

/** Welche Art von Referenz vor dem Wiederherstellen geklärt sein muss. */
export function storedHas(node: StoredNode, kind: 'session' | 'shell'): boolean {
  return node.kind === 'pane' ? node.content?.kind === kind : node.children.some((child) => storedHas(child, kind))
}

/**
 * Wie eine Session heute aufgeht: unter ihrer neuen ID, falls sie eine hat
 * (`replaces`), als Leseansicht, wenn sie nicht hier laufen kann
 * (`readOnly`). Archivierte fallen weg, ebenso Dateien aus `missing`.
 * Unbekannte Sessions fallen weg; mit `keepUnknown` bleiben sie, etwa
 * solange eine Liste nur noch nicht alles kennt. Eine Shell bleibt nur, solange
 * sie in `shells` steht, den Shells des Fensters (terminal/42); nach einem
 * Neustart der App sind es keine, ihre Felder fallen weg (terminal/48).
 */
export function resolveWith(
  sessions: readonly Session[],
  readOnly: (session: Session) => boolean,
  {
    missing = new Set<string>(),
    keepUnknown = false,
    shells = new Set<string>()
  }: { missing?: ReadonlySet<string>; keepUnknown?: boolean; shells?: ReadonlySet<string> } = {}
): Resolve {
  return (content) => {
    if (content.kind === 'file') return missing.has(content.path) ? undefined : content
    if (content.kind === 'shell') return shells.has(content.shell) ? content : undefined
    // Was nie gemerkt wird, kommt nur aus der laufenden Anordnung und geht auf, wie es ist.
    if (!storable(content)) return content
    const session = sessionByAnyId([...sessions], content.id)
    if (!session) return keepUnknown ? content : undefined
    if (session.archived) return undefined
    return { kind: 'session', id: session.id, reading: readOnly(session) }
  }
}

/** Ein Feld der Miniatur eines Workspace (`WorkspaceMiniature.vue`), in den Maßen von `MINIATURE`. */
interface MiniatureRect {
  x: number
  y: number
  width: number
  height: number
  active: boolean
}

/** Die Miniatur ist so groß wie im Clickdummy: 22 × 15. */
export const MINIATURE = { width: 22, height: 15 } as const

/** Jedes Feld als Rechteck mit einem halben Punkt Abstand; das aktive ist markiert. */
export function miniature(layout: Layout): MiniatureRect[] {
  const out: MiniatureRect[] = []
  const walk = (node: LayoutNode, x: number, y: number, width: number, height: number): void => {
    if (node.kind === 'pane') {
      const round = (value: number): number => Math.round(value * 10) / 10
      out.push({
        x: round(x + 0.5),
        y: round(y + 0.5),
        width: round(Math.max(1, width - 1)),
        height: round(Math.max(1, height - 1)),
        active: node.id === layout.active
      })
      return
    }
    let offset = 0
    node.children.forEach((child, at) => {
      const part = node.shares[at]! / 100
      if (node.direction === 'row') walk(child, x + offset * width, y, width * part, height)
      else walk(child, x, y + offset * height, width, height * part)
      offset += part
    })
  }
  walk(layout.root, 0, 0, MINIATURE.width, MINIATURE.height)
  return out
}
