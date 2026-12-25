/**
 * Die Felder des Hauptbereichs (oberflaechen-architektur/02): aktiv machen, teilen, füllen, sperren, vergrößern, ihre
 * Teiler und die Randzone beim Ziehen. Was ein Feld zeigt, sagt `view`; in welchem Tab es steht, `viewTabs`.
 */
import { defineStore } from 'pinia'
import { computed, ref, shallowRef } from 'vue'
import type { PaneId } from '../../../shared/pane'
import { edgeDropBox, moveToEdge, splitAtEdge, type DropTarget } from '../frame/edge-drop'
import {
  evenShares,
  neighbour,
  paneById,
  panes as panesOf,
  setShare,
  setShares,
  withoutResolvedContent,
  type Content,
  type Edge,
  type Layout,
  type LayoutNode,
  type NodePath
} from '../frame/layout'
import { mountedLayoutsOf, type NavigationStep } from '../frame/main-view'
import { paneShowing } from '../frame/pane-showing'
import { layoutOf } from '../frame/view-reducer'
import { arrange, sideFor } from '../frame/split-view'
import { useViewStore } from './view'
import { useViewFrameStore } from './view-frame'
import { useViewTabsStore } from './view-tabs'

export type { DropTarget } from '../frame/edge-drop'

export const useViewPanesStore = defineStore('viewPanes', () => {
  const frame = useViewFrameStore()
  const view = useViewStore()
  const tabs = useViewTabsStore()
  /** Über dieser Randzone schwebt gerade etwas, das man zieht. Noch ist nichts geteilt. */
  const hovering = ref<DropTarget>()
  /**
   * Ein Teiler wird gerade gezogen. Solange passen die Terminals ihre Größe nur
   * gedrosselt an, damit die PTY nicht bei jedem Pixel eine neue bekommt.
   */
  const dividerMoving = ref(false)
  /** Wie groß der Hauptbereich zuletzt war (`LayoutArea.vue`); 0 × 0, bis er gemessen ist. */
  const viewport = shallowRef({ width: 0, height: 0 })
  /** Die Felder der Anordnung des Workspace, auch wenn sie gerade nicht zu sehen ist. */
  const arrangementPanes = computed(() => (view.arrangement ? panesOf(view.arrangement) : []))
  /** Die montierten Felder: Ihre Dateien und Canvas leben, auch hinter einer Seite. */
  const retainedPanes = computed(() => mountedLayoutsOf(frame.frameNow()).flatMap(panesOf))
  const isPaneLocked = (pane: PaneId | undefined): boolean =>
    pane !== undefined && retainedPanes.value.some((entry) => entry.id === pane && entry.locked)

  function setPaneLocked(pane: PaneId, locked: boolean): void {
    void view.navigate({ type: 'lock-pane', pane, locked })
  }

  /** Die Sessions in der Anordnung des Fensters: Ihre Kacheln zeigen „in der Anordnung“. */
  const sessionsInArrangement = computed(
    () => new Set(arrangementPanes.value.flatMap(({ content }) => (content?.kind === 'session' ? content.id : [])))
  )

  /** Ein Klick in ein Feld macht es aktiv. Ohne Feld geschieht nichts. */
  function activate(pane: PaneId | undefined): void {
    if (pane !== undefined) void view.navigate({ type: 'activate', pane })
  }

  /**
   * Das Nachbarfeld in Richtung `edge` wird aktiv (app-rahmen/41). Ohne Nachbarn
   * geschieht nichts. Ein vergrößertes Feld stellt dabei die Anordnung wieder her:
   * Das Vergrößern endet, sobald ein anderes Feld aktiv wird (`advance`).
   */
  function activateNeighbour(edge: Edge): void {
    const now = view.layout
    if (!now) return
    const size = viewport.value
    const boxes = size.width && size.height ? arrange(now.root, size).panes : undefined
    activate(neighbour(now, now.active, edge, boxes))
  }

  /** Das aktive Feld füllt den Hauptbereich, oder die Anordnung ist wieder da. Mit nur einem Feld geschieht nichts. */
  function toggleMaximized(pane: PaneId | undefined = view.activePane): void {
    if (frame.maximized !== undefined) frame.maximize(undefined)
    else if (view.isSplit && pane !== undefined) {
      activate(pane)
      frame.maximize(pane)
    }
  }

  /** Stellt die Anordnung wieder her; `true`, wenn etwas vergrößert war (für Esc). */
  function restore(): boolean {
    const was = frame.maximized !== undefined
    frame.maximize(undefined)
    return was
  }

  /**
   * Der Teiler `index` der Teilung unter `path` steht jetzt bei `position`
   * Prozent ihrer Größe; kein Kind wird kleiner als `min` Prozent.
   */
  function moveDivider(path: NodePath, index: number, position: number, min: (node: LayoutNode) => number): void {
    frame.reshape((now) => setShare(now, path, index, position, min))
  }

  /** Die Teilung unter `path` übernimmt die gezeichneten Anteile, bevor ein Teiler sie ändert. */
  function takeShares(path: NodePath, shares: readonly number[]): void {
    frame.reshape((now) => setShares(now, path, shares))
  }

  function setDividerMoving(moving: boolean): void {
    dividerMoving.value = moving
  }

  /** Der Hauptbereich hat seine Größe gemessen. */
  function measured(size: { width: number; height: number }): void {
    viewport.value = size
  }

  /** Die Seite, an der ein neues Feld neben dem aktiven entsteht, auch im Workspace dahinter; ohne Anordnung rechts. */
  function side(): Edge {
    const now = view.layout ?? view.arrangement
    return now ? sideFor(now, viewport.value) : 'right'
  }

  /**
   * Ein neues Feld an der Seite `edge` des Feldes `pane` oder, mit `'root'`, am
   * äußeren Rand, mit `content` oder leer (terminal/56). Es wird aktiv. Gibt
   * seine ID, oder `undefined`, wenn keins entstand (kein solches Feld, keine
   * offene Anordnung, oder `content` stand schon in einem Feld).
   */
  function splitAt(target: DropTarget, content?: Content): PaneId | undefined {
    const before = new Set(view.panes.map(({ id }) => id))
    void view.navigate(splitAtEdge(target, content))
    const pane = view.activePane
    return pane !== undefined && !before.has(pane) ? pane : undefined
  }

  /** Teilt ein Feld aus seinem Menü oder per Kürzel. */
  function splitPane(edge: 'right' | 'bottom', pane = view.activePane): void {
    if (pane === undefined) return
    void view.navigate({ type: 'split', pane, edge })
  }

  /**
   * ✕ eines Feldes: Sein Platz geht an den Nachbarn. Das einzige Feld
   * bleibt leer stehen. Eine Datei oder Canvas mit
   * Änderungen fragt vorher (`navigate`). Das Versprechen erfüllt sich, wenn das
   * Feld zu ist oder man „Abbrechen“ wählte: Wer danach den Fokus setzt, wartet darauf.
   */
  async function closePane(pane: PaneId | undefined): Promise<void> {
    if (pane !== undefined) await view.navigate({ type: 'close-pane', pane })
  }

  /** Eine Auswahl aus einem freien Feld darf nur dieses Feld befüllen; was in einem anderen Tab steht, nicht. */
  function fillPane(pane: PaneId, content: Content, stillWanted = (): boolean => true): Promise<boolean> {
    const owner = view.restorations
    const valid = (): boolean => {
      if (view.restorations !== owner || !stillWanted()) return false
      const slot = view.arrangement && paneById(view.arrangement, pane)
      return !!slot && !slot.content && !slot.locked
    }
    const now = view.arrangement
    if (!now || !valid()) return Promise.resolve(false)
    const existing = paneShowing(now, content)
    if (existing) return view.navigate({ type: 'activate', pane: existing.id }, { valid })
    // Steht der Inhalt in einem anderen Tab, bleibt er dort (ein Zuhause, app-rahmen/94): Das freie Feld bleibt frei.
    if (tabs.homeOf(content) !== undefined) return Promise.resolve(false)
    return view.navigate(
      [
        { type: 'replace', pane, content },
        { type: 'activate', pane }
      ],
      { valid }
    )
  }

  /**
   * Schließt die Felder mit gelöschten Dateien, ohne zu fragen: Die Rückfrage
   * zum Löschen hat Ungespeichertes schon genannt (dateien/24). Bleibt kein
   * Feld, bleibt der Workspace-Tab leer, ein loser Tab geht zurück (`drop-pane`).
   */
  function closeDeletedFiles(gone: (path: string) => boolean): void {
    tabs.refreshHidden((content) => (content.kind === 'file' && gone(content.path) ? undefined : content))
    const deleted = view.panes.filter(({ content }) => content?.kind === 'file' && gone(content.path))
    if (!deleted.length) return
    if (keepMissing(deleted.map(({ id }) => id))) return
    const steps: NavigationStep[] = deleted.map(({ id }) => ({ type: 'drop-pane', pane: id }))
    void view.navigate(steps, { ask: false })
  }

  /**
   * Eine automatisch verschwundene Ressource lässt einen dauerhaften Platz frei: je Feld im Tab, der es hält, auch
   * einem dahinter. `true`: Jedes Feld steht in einer dauerhaften Anordnung und bleibt leer stehen.
   */
  function keepMissing(panes: readonly PaneId[]): boolean {
    const homes = panes.map((pane) =>
      tabs.tabs.list.find((tab) => !!layoutOf(tab.view) && !!paneById(layoutOf(tab.view)!, pane))
    )
    if (!homes.every((tab) => !!tab && layoutOf(tab.view)?.durable)) return false
    for (const [at, tab] of homes.entries()) {
      const pane = panes[at]!
      if (tab!.id === tabs.frontTab?.id) frame.reshape((now) => withoutResolvedContent(now, pane))
      else
        frame.editTab(tab!.id, (shown) =>
          shown.kind === 'open' ? { ...shown, layout: withoutResolvedContent(shown.layout, pane) } : shown
        )
    }
    return true
  }

  /** Eine gespeicherte Ansicht behält auch in freier Aufteilung ihre Plätze; ohne `tab` die des Workspace. */
  function retainWorkspaceSlots(tab = tabs.arrangementTab?.id): void {
    const durable = (layout: Layout): Layout => (layout.durable ? layout : { ...layout, durable: true })
    if (tab === undefined) return
    if (tab !== tabs.frontTab?.id)
      frame.editTab(tab, (shown) => (shown.kind === 'open' ? { ...shown, layout: durable(shown.layout) } : shown))
    else frame.reshape(durable)
    frame.restored()
  }

  /** Etwas schwebt über einer Randzone, oder mit `undefined` nicht mehr. */
  function hover(target: DropTarget | undefined): void {
    hovering.value = target
  }

  /**
   * Ob das Feld ein ✕ „Feld schließen“ hat: in einer Teilung immer, allein im
   * Vollbild, wenn es etwas zeigt (es bleibt leer stehen), sonst eine Shell
   * oder ein Overlay.
   */
  function canClosePane(pane: PaneId | undefined): boolean {
    if (pane === undefined) return false
    const content = view.contentOf(pane)
    const now = view.view
    if (view.isSplit || (now.kind === 'open' && now.overlay)) return true
    return content !== undefined
  }

  return {
    arrangementPanes,
    retainedPanes,
    isPaneLocked,
    setPaneLocked,
    sessionsInArrangement,
    canClosePane,
    closePane,
    activate,
    activateNeighbour,
    splitAt,
    previewEdge: (target: DropTarget, moved?: PaneId, content?: Content) =>
      edgeDropBox(
        frame.frameNow(),
        moved === undefined ? splitAtEdge(target, content) : moveToEdge(target, moved),
        viewport.value
      ),
    splitPane,
    fillPane,
    closeDeletedFiles,
    keepMissing,
    retainWorkspaceSlots,
    side,
    measured,
    /** Nur zum Lesen: Ändern geht über `hover`. */
    hovering: computed(() => hovering.value),
    hover,
    /** Nur zum Lesen: Ändern gehen `toggleMaximized` und `restore`. */
    maximized: computed(() => frame.maximized),
    toggleMaximized,
    restore,
    /** Nur zum Lesen: Ändern geht über `setDividerMoving`. */
    dividerMoving: computed(() => dividerMoving.value),
    setDividerMoving,
    balancePanes: () => frame.reshape(evenShares),
    moveDivider,
    takeShares
  }
})
