/**
 * Port „Browser-Host“: Gastseiten des Studios in nativen Views je Tab, mit CDP
 * (ADR 0020, Adaptervertrag aus Spike 03). Electron-Objekte bleiben im Adapter
 * (`src/main/adapters/electron/browser-host.ts`, design-studio/10).
 * Gründe als geschlossene Menge (`BrowserReason` in `src/shared/browser.ts`), nie
 * Ausnahme oder Text.
 */
import type { BrowserHostEvent, BrowserReason, DocumentRef, NodeRef, TabId, ViewportSize } from '../../shared/browser'
import type { GuestSource } from '../../shared/browser-policy'
import type { ElementAnchor, ElementCandidate, PageRect } from '../../shared/browser-marking'
import type { Refused } from '../../shared/file-problem'
import type { PageFacts, PageWanted } from '../../shared/studio/reanchor'
import type { Disposable } from './disposable'
import type { WindowConnection } from './connection'

export type { DocumentRef } from '../../shared/browser'

/** Das Fenster, dem ein Tab gehört: die Seite, deren Bereich ihn hält. */
export type BrowserOwner = Pick<WindowConnection, 'pageId'>

/**
 * Was ein Tab lädt, schon aufgelöst (design-studio/11): eine Datei mit ihrer
 * Wurzel (S12) oder eine registrierte Dev-Herkunft. Was die Quelle darf, folgt
 * daraus (`src/shared/browser-policy.ts`).
 */
export type GuestAddress = GuestSource

/** Ein Rechteck in CSS-Pixeln des Fensters, ohne Zoom (den rechnet der Adapter). */
export interface CssRect {
  x: number
  y: number
  width: number
  height: number
}
export interface CssPoint {
  x: number
  y: number
}
interface Size {
  width: number
  height: number
}

export type FrozenId = string

/**
 * Die Aufnahme vor dem Verbergen: JPEG, mit der Dokumentgeneration, zu der sie
 * gehört, und der Layoutgröße der Seite in CSS-Pixeln (`viewport`): Damit rechnet
 * die Oberfläche Punkte über dem Bild in Punkte der Seite um (design-studio/13).
 */
export interface FrozenView {
  frozenId: FrozenId
  document: DocumentRef
  size: Size
  viewport: ViewportSize
  jpeg: Uint8Array
  /** Wie weit die Seite beim Einfrieren gerollt war, in CSS-Pixeln (Marker, design-studio/15); fehlt, wenn unbekannt. */
  scroll?: { x: number; y: number } | undefined
}

/** Rolle, Name (gekürzt), Test-ID, bis zu drei Vorfahren, Box-Modell, Layout-Stilsatz; nie `value`. */
export interface ElementFacts {
  role: string
  name: string
  testId?: string
  ancestors: { role: string; name: string }[]
  box: CssRect
  styles: Record<string, string>
}

/**
 * Eine Aufnahme als PNG in Gerätepixeln (design-studio/14), mit der Layoutgröße der
 * Seite und dem Maßstab: Gerätepixel je CSS-Pixel.
 */
export interface CaptureBytes {
  png: Uint8Array
  size: Size
  viewport: ViewportSize
  scale: number
}

/**
 * Wo die View steht. `layout` ist die Layoutgröße der Seite in CSS-Pixeln
 * (Viewport-Preset, design-studio/12); ohne sie folgt die Seite der Größe der
 * View („An Fläche anpassen“). Ist das Rechteck kleiner als `layout`, zeigt die
 * View die Seite verkleinert. `clip` ist der sichtbare Teil des Rechtecks, wenn
 * ein rollender Vorfahr der Fläche es anschneidet: Die View behält ihre Größe,
 * gezeigt wird nur dieser Teil.
 */
export type Geometry =
  | { generation: number; rect: CssRect; clip?: CssRect; layout?: ViewportSize }
  | { generation: number; shown: false }

type BrowserNavigation = { kind: 'load'; address: GuestAddress } | { kind: 'back' | 'forward' | 'reload' | 'stop' }

/**
 * Eine Eingabe in den Gast ohne Selektor und ohne Tastenkürzel: Text in ein einfaches Feld, genau eine Option
 * einer Auswahlliste nach ihrem sichtbaren Namen (agent-driven-interactions/62), Scrollen (mit `at` an diesem
 * Punkt des Viewports, sonst in der Mitte) und die Layoutgröße.
 */
type GuestInteraction =
  | { kind: 'type'; node: number; text: string }
  | { kind: 'select'; node: number; label: string }
  | { kind: 'scroll'; deltaY: number; at?: CssPoint | undefined }
  | { kind: 'viewport'; width: number; height: number }
export type GuestControl = (
  document: DocumentRef,
  action: GuestInteraction,
  allowed: () => boolean
) => Promise<true | Refused<BrowserReason>>
export interface NetworkNotice {
  method: string
  status: number | 'failed'
  path: string
}
export interface BrowserHost {
  network?(tabId: TabId, receive: (item: NetworkNotice) => void): Disposable | undefined
  open(
    owner: BrowserOwner,
    tab: { tabId: TabId; slot: number; address: GuestAddress }
  ): Promise<DocumentRef | Refused<BrowserReason>>
  navigate(tabId: TabId, action: BrowserNavigation): Promise<DocumentRef | Refused<BrowserReason>>
  /** Letzte Meldung gewinnt; ältere Geometrie-Generationen werden verworfen. */
  place(tabId: TabId, geometry: Geometry): void
  /** Aufnahme vor dem Verbergen; das Bild trägt die Dokumentgeneration. */
  freeze(tabId: TabId): Promise<FrozenView | Refused<BrowserReason>>
  hide(tabId: TabId, frozenId: FrozenId): void
  thaw(tabId: TabId): void
  /** Der Knoten unter einem Punkt in CSS-Pixeln des Viewports, ohne Eingabe an die Seite. */
  hitTest(document: DocumentRef, point: CssPoint): Promise<NodeRef | Refused<BrowserReason>>
  describe(node: NodeRef): Promise<ElementFacts | Refused<BrowserReason>>
  /** Der Rahmen eines Knotens im Viewport (design-studio/13, Hover). */
  outline(node: NodeRef): Promise<PageRect | Refused<BrowserReason>>
  /** Der Anker zum Wiederfinden und der Rahmen im Viewport (design-studio/13); nie ein Eingabewert. */
  anchor(node: NodeRef): Promise<{ anchor: ElementAnchor; box: PageRect } | Refused<BrowserReason>>
  /** Die benannten Elemente der Seite für die Elementliste (design-studio/13). */
  candidates(document: DocumentRef): Promise<ElementCandidate[] | Refused<BrowserReason>>
  /** Die Seite für das Wiederfinden der Ziele (design-studio/19): nur Elemente der gesuchten Arten und Schlüssel. */
  pageFacts(document: DocumentRef, wanted: PageWanted): Promise<PageFacts | Refused<BrowserReason>>
  capture(document: DocumentRef, clip: CssRect): Promise<CaptureBytes | Refused<BrowserReason>>
  /** Ein Klick auf einen Knoten im Prüftab (design-studio/20); nur für seine Dokumentgeneration. */
  press(node: NodeRef, allowed?: () => boolean): Promise<true | Refused<BrowserReason>>
  interact?: GuestControl
  focusHost(tabId: TabId): void
  close(tabId: TabId): Promise<void>
  /** Alle Tabs eines Fensters schließen (Ende des Fensterbereichs). */
  closeScope(owner: BrowserOwner): Promise<void>
  on(listener: (event: BrowserHostEvent) => void): Disposable
  /**
   * Ob die Seite ein Gast dieses Hosts ist: Den Schutz der App-Seiten
   * (`guardEveryPage`, `guardPreviewFrames`) bekommt ein Gast nicht, seine
   * Quellpolicy setzt der Adapter (S9, Ticket 11).
   */
  isGuest(page: Pick<WindowConnection, 'pageId'>): boolean
}
