/**
 * Die gemerkte Anordnung einer Umgebung (app-rahmen/43, Plan
 * `.scratch/app-rahmen/specs/felder.md`, „Merken je Umgebung“): der Baum der
 * Felder mit ihren Inhalten und den Anteilen der Teiler, dazu das aktive Feld
 * als Stelle in Lesereihenfolge. Ohne IDs der Felder: Die vergibt das Fenster
 * beim Laden neu. Ohne leere Felder und ohne das Vergrößern. Shells stehen
 * mit der Nummer ihres Fensters darin; nach einem Neustart gibt es sie nicht mehr.
 *
 * Steht in `layouts.json` im Benutzerdatenordner (`main/windows/layout-store.ts`)
 * und geht so über den Vertrag (`app.layout`, `app.setLayout`). Pfade stehen
 * relativ zur Umgebung.
 */
import * as v from 'valibot'
import { MAX_PATH, sessionId } from './values'
import type { SessionId } from '../brands'

/**
 * Was ein gemerktes Feld zeigt; wie `Content` in `renderer/src/frame/layout.ts`.
 * Eine Shell steht darin, damit ihr Feld das Neuladen des Fensters übersteht
 * (terminal/48); beim Laden bleibt sie nur, wenn das Fenster sie noch hat.
 * `Id` ist gelesen die Marke `SessionId`, ungelesen ein `string` (technik/186).
 */
export type StoredContent<Id = SessionId> =
  | { kind: 'file'; path: string }
  | { kind: 'session'; id: Id; reading: boolean }
  | { kind: 'shell'; shell: string }

export type StoredNode<Id = SessionId> =
  | { kind: 'pane'; content: StoredContent<Id>; locked?: true }
  | { kind: 'split'; direction: 'row' | 'column'; children: StoredNode<Id>[]; shares: number[] }

export interface StoredLayout<Id = SessionId> {
  root: StoredNode<Id>
  /** Das aktive Feld: seine Stelle unter allen Feldern, von links nach rechts, von oben nach unten. */
  active: number
}

/**
 * Mehr Felder merkt die App nicht; eine Datei mit mehr ist kaputt. Die Zahl der
 * Felder ist nicht begrenzt (app-rahmen/38), die Grenze liegt darum weit über
 * dem, was man von Hand anlegt. Tiefe und Kinder je Teilung folgen ihr: Jede
 * Anordnung bis zu dieser Zahl von Feldern lässt sich merken, auch eine, die bei
 * jedem Teilen eine Ebene tiefer geht.
 */
export const MAX_STORED_PANES = 256
/** So tief verschachtelt höchstens: Mit `n` Feldern geht es nicht tiefer als `n` Ebenen. */
const MAX_DEPTH = MAX_STORED_PANES
/** So viele Kinder hat eine Teilung höchstens. */
const MAX_CHILDREN = MAX_STORED_PANES

/** Ein Pfad relativ zur Umgebung, mit `/`, ohne `..` und nicht absolut. */
const relativePath = v.pipe(
  v.string(),
  v.nonEmpty(),
  v.maxLength(MAX_PATH),
  v.check((path) => !/^([a-zA-Z]:|[\\/])/.test(path) && !path.split(/[\\/]/).includes('..'))
)

const content: v.GenericSchema<StoredContent<string>, StoredContent> = v.variant('kind', [
  v.object({ kind: v.literal('file'), path: relativePath }),
  v.object({ kind: v.literal('session'), id: sessionId, reading: v.boolean() }),
  v.object({ kind: v.literal('shell'), shell: v.pipe(v.string(), v.nonEmpty(), v.maxLength(64)) })
])

const share = v.pipe(v.number(), v.minValue(0), v.maxValue(100))

const node: v.GenericSchema<StoredNode<string>, StoredNode> = v.lazy(() =>
  v.variant('kind', [
    v.object({ kind: v.literal('pane'), content, locked: v.exactOptional(v.literal(true)) }),
    v.pipe(
      v.object({
        kind: v.literal('split'),
        direction: v.picklist(['row', 'column']),
        children: v.pipe(v.array(node), v.minLength(2), v.maxLength(MAX_CHILDREN)),
        shares: v.pipe(v.array(share), v.maxLength(MAX_CHILDREN))
      }),
      v.check((split) => split.shares.length === split.children.length)
    )
  ])
)

/** Wie viele Felder der Baum hat und wie tief er ist. */
function measure(at: StoredNode<string>, depth = 1): { panes: number; depth: number } {
  if (at.kind === 'pane') return { panes: 1, depth }
  return at.children.reduce(
    (sum, child) => {
      const one = measure(child, depth + 1)
      return { panes: sum.panes + one.panes, depth: Math.max(sum.depth, one.depth) }
    },
    { panes: 0, depth }
  )
}

/** Eine gemerkte Anordnung, wie sie die Datei und der Vertrag annehmen; alles andere ist kaputt. */
export const storedLayout: v.GenericSchema<StoredLayout<string>, StoredLayout> = v.pipe(
  v.object({ root: node, active: v.pipe(v.number(), v.integer(), v.minValue(0), v.maxValue(MAX_STORED_PANES - 1)) }),
  v.check((layout) => {
    const { panes, depth } = measure(layout.root)
    return panes <= MAX_STORED_PANES && depth <= MAX_DEPTH && layout.active < panes
  })
)
