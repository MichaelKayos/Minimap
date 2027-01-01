/**
 * Die gemerkte Anordnung einer Umgebung (app-rahmen/43, Plan
 * `.scratch/app-rahmen/specs/felder.md`, „Merken je Umgebung“): der Baum der
 * Felder mit ihren Inhalten und den Anteilen der Teiler, dazu das aktive Feld
 * als Stelle in Lesereihenfolge. Ohne IDs der Felder: Die vergibt das Fenster
 * beim Laden neu. Dauerhafte Plätze können leer sein. Ohne das Vergrößern. Shells stehen
 * mit der Nummer ihres Fensters darin; nach einem Neustart gibt es sie nicht mehr.
 *
 * Steht in `layouts.json` im Benutzerdatenordner (`main/windows/layout-store.ts`)
 * und geht so über den Vertrag (`app.layout`, `app.setLayout`). Pfade stehen
 * relativ zur Umgebung.
 */
import * as v from 'valibot'
import { MAX_PATH, sessionId } from './values'
import type { SessionId } from '../brands'
import { asObject } from '../util/as-object'

/**
 * Was ein gemerktes Feld zeigt; wie `Content` in `renderer/src/frame/layout.ts`.
 * Eine Shell steht darin, damit ihr Feld das Neuladen des Fensters übersteht
 * (terminal/48); beim Laden bleibt sie nur, wenn das Fenster sie noch hat.
 * `Id` ist gelesen die Marke `SessionId`, ungelesen ein `string` (architecture/102).
 */
export type StoredContent<Id = SessionId> =
  | { kind: 'file'; path: string }
  | { kind: 'session'; id: Id; reading: boolean }
  | { kind: 'shell'; shell: string }

export type StoredNode<Id = SessionId> =
  | { kind: 'pane'; content?: StoredContent<Id>; locked?: true }
  | { kind: 'split'; direction: 'row' | 'column'; children: StoredNode<Id>[]; shares: number[] }

export interface StoredLayout<Id = SessionId> {
  root: StoredNode<Id>
  /** Das aktive Feld: seine Stelle unter allen Feldern, von links nach rechts, von oben nach unten. */
  active: number
  /**
   * Dauerhafte Plätze (Vorlage, benannte Ansicht): Ein Feld, dessen Inhalt
   * fehlt, bleibt leer stehen. Eine feste Zahl von Feldern gibt es nicht.
   */
  durable?: true
  /** Nur gelesen: So schrieben frühere Fassungen `durable`. Neu geschrieben wird es nie (`isDurable`). */
  fixed?: true
}

/** Hat die gemerkte Anordnung dauerhafte Plätze, auch in der früheren Schreibweise `fixed`? */
export const isDurable = (layout: Pick<StoredLayout, 'durable' | 'fixed'>): boolean =>
  !!(layout.durable || layout.fixed)

/**
 * Mehr Felder merkt die App nicht; eine Datei mit mehr ist kaputt. Die Zahl der
 * Felder ist nicht begrenzt (app-rahmen/38), die Grenze liegt darum weit über
 * dem, was man von Hand anlegt. Tiefe und Kinder je Teilung folgen ihr: Jede
 * Anordnung bis zu dieser Zahl von Feldern lässt sich merken, auch eine, die bei
 * jedem Teilen eine Ebene tiefer geht.
 */
export const MAX_STORED_PANES = 256
/** So viele Kinder hat eine Teilung höchstens. */
const MAX_CHILDREN = MAX_STORED_PANES

/** Ein Pfad relativ zur Umgebung, mit `/`, ohne `..` und nicht absolut. */
const relativePath = v.pipe(
  v.string(),
  v.nonEmpty(),
  v.maxLength(MAX_PATH),
  v.check((path) => !/^([a-zA-Z]:|[\\/])/.test(path) && !path.split(/[\\/]/).includes('..'))
)

const sessionContent = v.object({ kind: v.literal('session'), id: sessionId, reading: v.boolean() })
const shellContent = v.object({ kind: v.literal('shell'), shell: v.pipe(v.string(), v.nonEmpty(), v.maxLength(64)) })

const content: v.GenericSchema<StoredContent<string>, StoredContent> = v.variant('kind', [
  v.object({ kind: v.literal('file'), path: relativePath }),
  sessionContent,
  shellContent
])

/** Was die rechte Seitenleiste zeigt: eine Session oder eine Shell, nie eine Datei. */
export type StoredSidebarContent<Id = SessionId> = Exclude<StoredContent<Id>, { kind: 'file' }>

/**
 * Die gemerkte Wahl der rechten Seitenleiste je Umgebung (native-agent-sessions/53, D50),
 * in `right-sidebar.json` (`main/windows/right-sidebar-store.ts`).
 */
export const storedSidebarContent: v.GenericSchema<StoredSidebarContent<string>, StoredSidebarContent> = v.variant(
  'kind',
  [sessionContent, shellContent]
)

const share = v.pipe(v.number(), v.minValue(0), v.maxValue(100))

const node: v.GenericSchema<StoredNode<string>, StoredNode> = v.lazy(() =>
  v.variant('kind', [
    v.object({ kind: v.literal('pane'), content: v.exactOptional(content), locked: v.exactOptional(v.literal(true)) }),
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

/** Begrenzt die Baumtiefe vor der rekursiven Prüfung. Jede gültige Teilung hat mindestens zwei Kinder. */
function countPanes(root: unknown): number {
  const pending = [root]
  let panes = 0
  while (pending.length && panes + pending.length <= MAX_STORED_PANES) {
    const { kind, children } = asObject(pending.pop())
    if (kind === 'pane') {
      panes++
      continue
    }
    if (kind !== 'split' || !Array.isArray(children) || children.length < 2 || children.length > MAX_CHILDREN) return 0
    for (const child of children) pending.push(child)
  }
  return pending.length ? 0 : panes
}

function fits(value: unknown): boolean {
  const { root, active } = asObject(value)
  return typeof active === 'number' && active >= 0 && active < countPanes(root)
}

/** Eine gemerkte Anordnung, wie sie die Datei und der Vertrag annehmen; alles andere ist kaputt. */
export const storedLayout: v.GenericSchema<StoredLayout<string>, StoredLayout> = v.pipe(
  v.custom<StoredLayout<string>>(fits),
  v.object({
    root: node,
    active: v.pipe(v.number(), v.integer(), v.minValue(0), v.maxValue(MAX_STORED_PANES - 1)),
    durable: v.exactOptional(v.literal(true)),
    fixed: v.exactOptional(v.literal(true))
  })
)
