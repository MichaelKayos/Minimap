import { useFileJumps } from '../composables/use-file-jumps'
import { defineStore } from 'pinia'
import { computed, ref, shallowRef } from 'vue'
import type { PaneId } from '../../../shared/pane'
import {
  evenShares,
  neighbour,
  paneById,
  paneOfFile as findFilePane,
  paneOfSession as findSessionPane,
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
import { paneShowing } from '../frame/pane-showing'
import { fromStored, refresh, storedPaneCount, type Resolve } from '../frame/layout-memory'
import { edgeDropBox, moveToEdge, splitAtEdge, type DropTarget } from '../frame/edge-drop'
import type { StoredLayout } from '../../../shared/contract/stored-layout'
import {
  activePaneOf,
  advance,
  arrangementOf,
  fileOf,
  layoutOf,
  leftContents,
  readingOf,
  retainedLayoutOf,
  terminalOf,
  viaOf,
  type Frame,
  type NavigationStep,
  type Step
} from '../frame/main-view'
import { overviewWorktreeOf, worktreeHereOf } from '../frame/worktree-here'
import { pageOf, pluginPageRuns, type SimplePage } from '../frame/pages'
import { createViewTransitions, type WorkspaceHistory } from '../frame/view-transitions'
import type { LineTarget } from '../preview/line-target'
import type { View } from '../frame/view-history'
import { arrange, sideFor } from '../sessions/split-view'
import { useNavigationGuards } from './leave-guards'
import { usePluginRegisterStore } from './plugin-register'
import type { SessionId } from '../../../shared/brands'

export type { DropTarget } from '../frame/edge-drop'

/** Was sich im Hauptbereich geändert hat: die Ansicht vorher und nachher und die Inhalte, die die Anordnung verlassen haben. */
export interface ViewChange {
  before: View
  after: View
  left: readonly Content[]
  /** Eine bewusst veränderte Anordnung darf einen Teilstand der Wiederherstellung ersetzen. */
  arrangementEdited: boolean
  workspaceHistory?: WorkspaceHistory
}

/**
 * Was der Hauptbereich zeigt (user-interface/02): die eine `View` dieses Fensters.
 * Alles andere liest sie hier ab. `navigate` und `switchWorkspace` planen eine Änderung:
 * erst rechnet der Reducer (`advance` in `main-view.ts`), dann fragen die
 * Wächter, falls ein Feld mit Ungespeichertem geht, dann steht der neue Stand,
 * und zuletzt hören Eintritt und Austritt davon (`onNavigated`). Eine offene
 * Ansicht ist eine Anordnung von Feldern (`layout.ts`); die IDs neuer Felder
 * zählt dieser Store hoch.
 */
export const useViewStore = defineStore('view', () => {
  const view = shallowRef<View>({ kind: 'grid' })
  /** Über dieser Randzone schwebt gerade etwas, das man zieht. Noch ist nichts geteilt. */
  const hovering = ref<DropTarget>()
  /**
   * Ein Teiler wird gerade gezogen. Solange passen die Terminals ihre Größe nur
   * gedrosselt an, damit die PTY nicht bei jedem Pixel eine neue bekommt.
   */
  const dividerMoving = ref(false)
  /**
   * Das Feld, das den ganzen Hauptbereich füllt (app-rahmen/42). Nur die Oberfläche
   * des Fensters: nicht in `View`, also weder im Verlauf noch in `layouts.json`.
   */
  const maximized = ref<PaneId>()
  /**
   * Die Anordnung, solange Raster, Liste oder Board sie verdecken (app-rahmen/43):
   * Zurück zum Raster gibt sie nicht auf. Ihre Felder bleiben im Fenster, mit
   * Terminals, Dateien samt ungespeicherten Änderungen und Canvas, und kommen
   * über den Bereich Workspace, eine Kachel oder den Explorer zurück. Nicht in
   * `View`, also nicht im Verlauf. Es gibt höchstens eine Anordnung: gezeigt
   * (`layout`) oder behalten (`parked`).
   */
  const parked = shallowRef<Layout>()
  /** Wie groß der Hauptbereich zuletzt war (`LayoutArea.vue`); 0 × 0, bis er gemessen ist. */
  const viewport = shallowRef({ width: 0, height: 0 })
  /**
   * Zählt jedes Wiederherstellen durch Zurück und Vor (app-rahmen/44): Danach
   * rollt der Hauptbereich das aktive Feld ins Bild, auch wenn es dieselbe ID hat.
   */
  const restorations = ref(0)
  /** Ein verschobenes Feld kommt auch dann ins Bild, wenn es aktiv blieb. */
  const paneMoves = ref(0)
  /** Wie viele Feld-IDs dieses Fensters schon vergeben hat: Keine kommt zweimal. */
  let paneCount = 0
  /**
   * Sprünge zur Zeile je Feld (terminal/60), bis die Vorschau sie ausführt
   * oder verwirft (`takeJump`). Nur die Oberfläche des Augenblicks wie die
   * Schreibmarke: nicht im Inhalt des Feldes und nicht in `View`, also weder
   * im Verlauf noch in `layouts.json`, und kein Wechsel der Ansicht.
   */
  const { queueJump, jumpOf, takeJump, dropStaleJumps } = useFileJumps()
  /** Wer nach jedem Wechsel Eintritt und Austritt behandelt (Terminals, Board, Verlauf). */
  const listeners = new Set<(change: ViewChange) => void>()

  const frameNow = (): Frame => ({
    view: view.value,
    parked: parked.value,
    maximized: maximized.value,
    paneCount
  })

  /** Setzt den neuen Stand, an der einen Stelle; hat sich die Anordnung oder Ansicht geändert, hören die Zuhörer davon. */
  function commit(after: Frame, workspaceHistory?: WorkspaceHistory, edited = true): void {
    const before = frameNow()
    view.value = after.view
    parked.value = after.parked
    maximized.value = after.maximized
    paneCount = after.paneCount
    if (!workspaceHistory && after.view === before.view && after.parked === before.parked) return
    dropStaleJumps(retainedPanes.value)
    const change = {
      before: before.view,
      after: after.view,
      left: leftContents(retainedLayoutOf(before), retainedLayoutOf(after)),
      arrangementEdited: edited && arrangementOf(before) !== arrangementOf(after),
      ...(workspaceHistory && { workspaceHistory })
    }
    for (const listener of [...listeners]) listener(change)
  }

  const { navigate, switchWorkspace } = createViewTransitions({
    frameNow,
    commit,
    guards: useNavigationGuards(),
    restored: () => {
      restorations.value += 1
    },
    moved: () => {
      paneMoves.value += 1
    }
  })

  /** Meldet einen Zuhörer an, der nach jedem Wechsel läuft; zurück kommt die Abmeldung. */
  function onNavigated(listener: (change: ViewChange) => void): () => void {
    listeners.add(listener)
    return () => listeners.delete(listener)
  }

  /** Zurück zum Raster (app-rahmen/43): Die Anordnung bleibt, wie sie ist; ohne Anordnung geht das Vollbild. */
  function park(): Promise<boolean> {
    return navigate({ type: 'park' })
  }

  /** Den Workspace öffnen: Die behaltene Anordnung kommt unverändert zurück, mit dem zuletzt aktiven Feld. */
  function unpark(): Promise<boolean> {
    return navigate({ type: 'unpark' })
  }

  /** Die Anordnung der offenen Ansicht. */
  const layout = computed(() => layoutOf(view.value))
  /** Die Anordnung des Fensters, gezeigt oder behalten. */
  const arrangement = computed(() => arrangementOf(frameNow()))
  const detail = computed(() => (view.value.kind === 'detail' ? activePaneOf(view.value) : undefined))
  /** Die Felder der Anordnung des Fensters, auch wenn sie gerade nicht zu sehen ist. */
  const arrangementPanes = computed(() => (arrangement.value ? panesOf(arrangement.value) : []))
  const retainedPanes = computed(() => {
    const retained = retainedLayoutOf(frameNow())
    return retained ? panesOf(retained) : []
  })
  const isPaneLocked = (pane: PaneId | undefined): boolean =>
    pane !== undefined && retainedPanes.value.some((entry) => entry.id === pane && entry.locked)

  function setPaneLocked(pane: PaneId, locked: boolean): void {
    void navigate({ type: 'lock-pane', pane, locked })
  }
  /** Die Sessions in der Anordnung des Fensters: Ihre Kacheln zeigen „in der Anordnung“. */
  const sessionsInArrangement = computed(
    () => new Set(arrangementPanes.value.flatMap(({ content }) => (content?.kind === 'session' ? content.id : [])))
  )

  /** Die behaltene Anordnung auf dem Stand von heute (`refresh`): Was es nicht mehr gibt, fällt weg. */
  function refreshParked(resolve: Resolve): void {
    if (parked.value) parked.value = refresh(parked.value, resolve)
  }

  /**
   * Die gemerkte Anordnung der Umgebung steht bereit (`layouts.json`), mit neuen
   * IDs. Hat das Fenster inzwischen schon eine, bleibt es bei der.
   */
  function offerRemembered(stored: StoredLayout, resolve: Resolve, durable = false): void {
    if (arrangement.value) return
    const restored = fromStored(stored, paneCount + 1, resolve, durable)
    paneCount += storedPaneCount(stored)
    parked.value = restored
  }
  /** Alle Felder in Lesereihenfolge; ohne Anordnung keins. */
  const panes = computed(() => (layout.value ? panesOf(layout.value) : []))
  /** Das Feld mit der Tastatur. */
  const activePane = computed<PaneId | undefined>(() => layout.value?.active)
  /** Das aktive Feld mit seinem Inhalt. */
  const active = computed(() => activePaneOf(view.value))
  /** Mehr als ein Feld: Jedes hat ein ✕, das aktive ist hervorgehoben. */
  const isSplit = computed(() => panes.value.length > 1)
  /** Die Session im Terminal des aktiven Feldes. */
  const activeTerminal = computed(() => terminalOf(active.value?.content))
  /** Die Session in der Leseansicht des aktiven Feldes. */
  const activeReading = computed(() => readingOf(active.value?.content))
  /** Die Datei im aktiven Feld, relativ zur Umgebung. */
  const activeFile = computed(() => fileOf(active.value?.content))
  /** Die Sessions, deren Terminal in einem Feld steht. */
  const terminalIds = computed(() => panes.value.flatMap(({ content }) => terminalOf(content) ?? []))
  /** Der Hauptbereich zeigt die neue Session, die noch keine ID hat. */
  const newSessionShown = computed(() => view.value.kind === 'starting')
  /** Die Seite statt des Rasters (`pages.ts`): Archiv, Beendete, Features oder Board; nicht unter einem Vollbild. */
  const page = computed(() => pageOf(view.value))
  /** Der gezeigte Worktree, auch unter dem Diff aus seiner Ansicht; `path` `null` heißt Hauptordner (worktree-management/09, 30). */
  const worktree = computed(() => worktreeHereOf(view.value))
  /** Derselbe Worktree, auch hinter einem Overlay: was die Übersicht zeigt (worktree-management/30). */
  const overviewWorktree = computed(() => overviewWorktreeOf(view.value))
  /** Features oder Board, auch unter einem Vollbild. */
  const workflowView = computed(() => viaOf(view.value)?.kind)
  /** Das geöffnete Epic (workflow-board/49): in der Übersicht seine Seite, im Board der Rückweg dorthin. */
  const epic = computed(() => viaOf(view.value)?.epic)

  /** Was das Feld zeigt. */
  function contentOf(pane: PaneId | undefined): Content | undefined {
    return pane === undefined || !layout.value ? undefined : paneById(layout.value, pane)?.content
  }

  /**
   * Ob das Feld ein ✕ „Feld schließen“ hat: in einer Teilung immer, allein im
   * Vollbild, wenn es etwas zeigt (es bleibt leer stehen), sonst eine Shell
   * oder ein Overlay.
   */
  function canClosePane(pane: PaneId | undefined): boolean {
    if (pane === undefined) return false
    const content = contentOf(pane)
    const now = view.value
    if (isSplit.value || (now.kind === 'detail' && now.under)) return true
    return now.kind === 'open' ? content !== undefined : content?.kind === 'shell'
  }

  /** Das Feld mit der Session, als Terminal oder Leseansicht. */
  function paneOfSession(sessionId: SessionId): PaneId | undefined {
    return layout.value && findSessionPane(layout.value, sessionId)?.id
  }

  /** Das Feld mit der Datei, relativ zur Umgebung. */
  function paneOfFile(path: string): PaneId | undefined {
    return layout.value && findFilePane(layout.value, path)?.id
  }

  /** Die Sessions, die in einem Feld stehen, als Terminal oder Leseansicht: Sie lassen sich nicht noch einmal öffnen. */
  const sessionsInPanes = computed(
    () => new Set(panes.value.flatMap(({ content }) => (content?.kind === 'session' ? content.id : [])))
  )
  /** Die Dateien, die in einem Feld stehen. */
  const filesInPanes = computed(
    () => new Set(panes.value.flatMap(({ content }) => (content?.kind === 'file' ? content.path : [])))
  )

  /** Das Feld mit dem Terminal der Session. */
  function paneOfTerminal(sessionId: SessionId): PaneId | undefined {
    return panes.value.find(({ content }) => terminalOf(content) === sessionId)?.id
  }

  /** Ob das Terminal der Session die Tastatur bekommt: wenn es im aktiven Feld steht. */
  function hasKeys(sessionId: SessionId): boolean {
    const pane = paneOfTerminal(sessionId)
    return pane !== undefined && pane === activePane.value
  }

  /** Das aktive Feld füllt den Hauptbereich, oder die Anordnung ist wieder da. Mit nur einem Feld geschieht nichts. */
  function toggleMaximized(pane: PaneId | undefined = activePane.value): void {
    if (maximized.value !== undefined) maximized.value = undefined
    else if (isSplit.value && pane !== undefined) {
      activate(pane)
      maximized.value = pane
    }
  }

  /** Stellt die Anordnung wieder her; `true`, wenn etwas vergrößert war (für Esc). */
  function restore(): boolean {
    const was = maximized.value !== undefined
    maximized.value = undefined
    return was
  }

  /** Ein Klick in ein Feld macht es aktiv. Ohne Feld geschieht nichts. */
  function activate(pane: PaneId | undefined): void {
    if (pane !== undefined) void navigate({ type: 'activate', pane })
  }

  /**
   * Das Nachbarfeld in Richtung `edge` wird aktiv (app-rahmen/41). Ohne Nachbarn
   * geschieht nichts. Ein vergrößertes Feld stellt dabei die Anordnung wieder her:
   * Das Vergrößern endet, sobald ein anderes Feld aktiv wird (`advance`).
   */
  function activateNeighbour(edge: Edge): void {
    const now = layout.value
    if (!now) return
    const size = viewport.value
    const boxes = size.width && size.height ? arrange(now.root, size).panes : undefined
    activate(neighbour(now, now.active, edge, boxes))
  }

  /** Die Anordnung ändert sich ohne neues Feld, etwa am Teiler: kein Weg, der fragt. */
  function changeLayout(change: (layout: Layout) => Layout): void {
    commit(advance(frameNow(), { type: 'reshape', change }))
  }

  /**
   * Der Teiler `index` der Teilung unter `path` steht jetzt bei `position`
   * Prozent ihrer Größe; kein Kind wird kleiner als `min` Prozent.
   */
  function moveDivider(path: NodePath, index: number, position: number, min: (node: LayoutNode) => number): void {
    changeLayout((now) => setShare(now, path, index, position, min))
  }

  /** Die Teilung unter `path` übernimmt die gezeichneten Anteile, bevor ein Teiler sie ändert. */
  function takeShares(path: NodePath, shares: readonly number[]): void {
    changeLayout((now) => setShares(now, path, shares))
  }

  function setDividerMoving(moving: boolean): void {
    dividerMoving.value = moving
  }

  /** Der Hauptbereich hat seine Größe gemessen. */
  function measured(size: { width: number; height: number }): void {
    viewport.value = size
  }

  /**
   * Öffnet `content` ohne zu ersetzen (terminal/35): ein neues Feld rechts neben
   * dem aktiven oder, wenn dort kein Platz ist, darunter (`sideFor`). Eine
   * behaltene Anordnung kommt dabei zurück.
   */
  function open(content: Content): Promise<boolean> {
    return navigate([{ type: 'unpark' }, { type: 'open', content, edge: side() }])
  }

  function showDetail(content: Content): Promise<boolean> {
    return navigate({ type: 'detail', content })
  }

  /** Über dem Workspace mit dem ganzen Platz; ✕ oder Esc holen die Anordnung zurück (`openOverlay`). */
  function showOverlay(content: Content): Promise<boolean> {
    return navigate({ type: 'overlay', content })
  }

  /** Schließt das Overlay mit dem Feld `pane`; `true`, wenn es offen war (für Esc). */
  function closeOverlay(pane: PaneId): boolean {
    const now = view.value
    if (now.kind !== 'detail' || !now.under || now.layout.active !== pane) return false
    void navigate({ type: 'close-pane', pane: now.layout.active })
    return true
  }

  /** Die Seite, an der ein neues Feld neben dem aktiven entsteht, auch in der behaltenen Anordnung; ohne Anordnung rechts. */
  function side(): Edge {
    return arrangement.value ? sideFor(arrangement.value, viewport.value) : 'right'
  }

  /**
   * Zeigt die Datei im Hauptbereich (Explorer, Cmd+P, Board): in ihrem Feld oder
   * in einem neuen (terminal/35). Aus dem Raster kommt dabei die behaltene
   * Anordnung zurück (app-rahmen/43). Nichts verlässt ein Feld, also fragt
   * nichts. Das Versprechen bleibt für Aufrufer, die danach den Fokus setzen.
   * Mit `target` springt das Feld der Datei zu dieser Zeile (terminal/60), auch
   * wenn es sie schon zeigt; jeder Aufruf ist ein neuer Sprung. Zeigt die
   * Detailansicht eine Session oder ein Terminal, etwa nach dem Klick auf einen
   * Pfad in dessen Ausgabe, kommt die Datei daneben wie bei „Rechts daneben
   * öffnen“: Das Terminal bleibt sichtbar (terminal/59).
   */
  async function showFile(path: string, target?: LineTarget): Promise<void> {
    const content: Content = { kind: 'file', path }
    const beside = detail.value?.content !== undefined && detail.value.content.kind !== 'file'
    const shown = beside ? await navigate({ type: 'split', edge: side(), content }) : await open(content)
    if (shown && target) jumpTo(path, target)
  }

  /** Das Feld, das die Datei zeigt (zuerst das aktive), springt zu `target`. */
  function jumpTo(path: string, target: LineTarget): void {
    const pane = activeFile.value === path ? activePane.value : paneOfFile(path)
    if (pane !== undefined) queueJump(pane, path, target)
  }

  /**
   * „Rechts daneben öffnen“ und „Darunter öffnen“: die Datei im neuen Feld neben
   * dem aktiven, ohne zu ziehen (U20). Zeigt der Hauptbereich nichts, öffnet sie
   * sich dort. Mit `target` springt das neue Feld zu dieser Zeile, wie bei
   * `showFile` (suche/06: Mod+Enter auf einer Fundstelle).
   */
  function showFileBeside(path: string, edge: Edge = 'right', target?: LineTarget): void {
    const content: Content = { kind: 'file', path }
    if (!detail.value && !arrangement.value) return void showFile(path, target)
    const shown = detail.value
      ? navigate({ type: 'split', edge, content })
      : navigate([{ type: 'unpark' }, { type: 'split', edge, content }])
    if (target) void shown.then((done) => done && jumpTo(path, target))
  }

  /**
   * Ein neues Feld an der Seite `edge` des Feldes `pane` oder, mit `'root'`, am
   * äußeren Rand, mit `content` oder leer (terminal/56). Es wird aktiv. Gibt
   * seine ID, oder `undefined`, wenn keins entstand (kein solches Feld, keine
   * offene Anordnung, oder `content` stand schon in einem Feld).
   */
  function splitAt(target: DropTarget, content?: Content): PaneId | undefined {
    const before = new Set(panes.value.map(({ id }) => id))
    void navigate(splitAtEdge(target, content))
    const pane = activePane.value
    return pane !== undefined && !before.has(pane) ? pane : undefined
  }

  /** Teilt ein Feld aus seinem Menü oder per Kürzel. */
  function splitPane(edge: 'right' | 'bottom', pane = activePane.value): void {
    if (pane === undefined) return
    void navigate({ type: 'split', pane, edge })
  }

  /** Loslassen einer Datei in einer Randzone: im neuen Feld an dieser Seite. */
  function showFileAt(target: DropTarget, path: string): void {
    splitAt(target, { kind: 'file', path })
  }

  /** Eine Auswahl aus einem freien Feld darf nur dieses Feld befüllen. */
  function fillPane(pane: PaneId, content: Content, stillWanted = (): boolean => true): Promise<boolean> {
    const owner = restorations.value
    const valid = (): boolean => {
      if (restorations.value !== owner || !stillWanted()) return false
      const slot = arrangement.value && paneById(arrangement.value, pane)
      return !!slot && !slot.content && !slot.locked
    }
    const now = arrangement.value
    if (!now || !valid()) return Promise.resolve(false)
    const existing = paneShowing(now, content)
    if (existing) return navigate([{ type: 'unpark' }, { type: 'activate', pane: existing.id }], { valid })
    return navigate([{ type: 'unpark' }, { type: 'replace', pane, content }, { type: 'activate', pane }], { valid })
  }

  /**
   * Schließt die Felder mit gelöschten Dateien, ohne zu fragen: Die Rückfrage
   * zum Löschen hat Ungespeichertes schon genannt (dateien/24). Bleibt kein
   * Feld, geht das Vollbild.
   */
  function closeDeletedFiles(gone: (path: string) => boolean): void {
    refreshParked((content) => (content.kind === 'file' && gone(content.path) ? undefined : content))
    const deleted = panes.value.filter(({ content }) => content?.kind === 'file' && gone(content.path))
    if (!deleted.length) return
    if (keepMissing(deleted.map(({ id }) => id))) return
    const steps: Step[] = deleted.map(({ id }) => ({ type: 'close', pane: id }))
    // Das letzte Feld schließt nicht (`close`): Waren alle gelöscht, geht das Vollbild.
    if (deleted.length === panes.value.length) steps.push({ type: 'leave' })
    void navigate(steps as NavigationStep[], { ask: false })
  }

  /** Eine automatisch verschwundene Ressource lässt einen dauerhaften Platz frei. */
  function keepMissing(panes: readonly PaneId[]): boolean {
    const current = layout.value
    if (!current?.durable) return false
    changeLayout((layout) => panes.reduce(withoutResolvedContent, layout))
    return true
  }

  /** Eine gespeicherte Ansicht behält auch in freier Aufteilung ihre Plätze. */
  function retainWorkspaceSlots(): void {
    const durable = (layout: Layout): Layout => (layout.durable ? layout : { ...layout, durable: true })
    if (parked.value) parked.value = durable(parked.value)
    else changeLayout(durable)
    restorations.value += 1
  }

  /**
   * Zeigt die Seite einer laufenden Kern-Erweiterung beim Namen (erweiterungen/36, etwa `studio` aus dem Kern): Die
   * Anordnung bleibt behalten. Läuft die Erweiterung nicht oder fehlt sie, `false`, und nichts ändert sich.
   */
  async function navigatePluginPage(name: string): Promise<boolean> {
    if (!pluginPageRuns(name, usePluginRegisterStore().running)) return false
    return navigate([{ type: 'park' }, { type: 'page', kind: name as SimplePage }])
  }

  /** Etwas schwebt über einer Randzone, oder mit `undefined` nicht mehr. */
  function hover(target: DropTarget | undefined): void {
    hovering.value = target
  }

  return {
    /** Nur zum Lesen: Ändern geht über `navigate` oder `switchWorkspace`. */
    view: computed(() => view.value),
    navigate,
    navigatePluginPage,
    switchWorkspace,
    onNavigated,
    /** Nur zum Lesen: Ändern geht über `navigate`. */
    restorations: computed(() => restorations.value),
    paneMoves: computed(() => paneMoves.value),
    layout,
    /** Nur zum Lesen: Die behaltene Anordnung ändern `navigate`, `refreshParked` und `offerRemembered`. */
    parked: computed(() => parked.value),
    arrangement,
    arrangementPanes,
    detail,
    retainedPanes,
    isPaneLocked,
    setPaneLocked,
    sessionsInArrangement,
    park,
    unpark,
    refreshParked,
    offerRemembered,
    panes,
    activePane,
    active,
    isSplit,
    activeTerminal,
    activeReading,
    activeFile,
    terminalIds,
    newSessionShown,
    page,
    worktree,
    overviewWorktree,
    workflowView,
    epic,
    /** Nur zum Lesen: Ändern geht über `hover`. */
    hovering: computed(() => hovering.value),
    contentOf,
    canClosePane,
    paneOfSession,
    paneOfFile,
    sessionsInPanes,
    filesInPanes,
    paneOfTerminal,
    hasKeys,
    activate,
    activateNeighbour,
    open,
    showDetail,
    showOverlay,
    closeOverlay,
    showFile,
    queueJump,
    jumpOf,
    takeJump,
    showFileBeside,
    showFileAt,
    fillPane,
    splitAt,
    previewEdge: (target: DropTarget, moved?: PaneId, content?: Content) =>
      edgeDropBox(
        frameNow(),
        moved === undefined ? splitAtEdge(target, content) : moveToEdge(target, moved),
        viewport.value
      ),
    splitPane,
    closeDeletedFiles,
    keepMissing,
    retainWorkspaceSlots,
    side,
    measured,
    /** Nur zum Lesen: Ändern gehen `toggleMaximized` und `restore`. */
    maximized: computed(() => maximized.value),
    toggleMaximized,
    restore,
    /** Nur zum Lesen: Ändern geht über `setDividerMoving`. */
    dividerMoving: computed(() => dividerMoving.value),
    balancePanes: () => changeLayout(evenShares),
    moveDivider,
    takeShares,
    setDividerMoving,
    hover
  }
})
