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
import { fromStored, refresh, storedPaneCount, type Resolve } from '../frame/layout-memory'
import type { StoredLayout } from '../../../shared/contract/stored-layout'
import {
  activePaneOf,
  advance,
  arrangementOf,
  fileOf,
  layoutOf,
  leavingOf,
  leftContents,
  readingOf,
  retainedLayoutOf,
  terminalOf,
  viaOf,
  workspaceFrame,
  type Frame,
  type NavigationStep,
  type Step
} from '../frame/main-view'
import { pageOf } from '../frame/pages'
import type { LineTarget } from '../preview/line-target'
import type { View } from '../frame/view-history'
import { arrange, sideFor } from '../sessions/split-view'
import { createFixedPlacement } from '../composables/use-fixed-placement'
import { m } from '../composables/use-i18n'
import { paneShowing } from '../frame/fixed-layout'
import { useLeaveGuardsStore } from './leave-guards'
import type { SessionId } from '../../../shared/brands'

/** Wohin beim Ziehen etwas fiele: an die Seite eines Feldes oder an den äußeren Rand (`root`). */
export interface DropTarget {
  pane: PaneId | 'root'
  edge: Edge
}

/** Ein Sprung zur Zeile (terminal/60), der auf die Vorschau seines Feldes wartet: für diese Datei, einmal. */
interface Jump extends LineTarget {
  path: string
}

/** Was sich im Hauptbereich geändert hat: die Ansicht vorher und nachher und die Inhalte, die die Anordnung verlassen haben. */
export interface ViewChange {
  before: View
  after: View
  left: readonly Content[]
  workspaceHistory?: { mode: 'record' | 'reset'; before: View }
}

function exactRestore(step: Step): boolean {
  return step.type === 'restore' && step.view.kind === 'open' && !!step.view.restoreShares
}

interface WorkspaceSwitch {
  history?: 'record' | 'reset'
  valid?: () => boolean
  onCommit?: () => void
}

/**
 * Was der Hauptbereich zeigt (technik/136): die eine `View` dieses Fensters.
 * Alles andere liest sie hier ab. `navigate` und `switchWorkspace` planen eine Änderung:
 * erst rechnet der Reducer (`advance` in `main-view.ts`), dann fragen die
 * Wächter, falls ein Feld mit Ungespeichertem geht, dann steht der neue Stand,
 * und zuletzt hören Eintritt und Austritt davon (`onNavigated`). Eine offene
 * Ansicht ist eine Anordnung von Feldern (`layout.ts`); die IDs neuer Felder
 * zählt dieser Store hoch.
 */
export const useViewStore = defineStore('view', () => {
  const guards = useLeaveGuardsStore()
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
   * über „Workspace öffnen“, eine Kachel oder den Explorer zurück. Nicht in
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
  const jumps = shallowRef<ReadonlyMap<PaneId, Jump>>(new Map())
  /** Wer nach jedem Wechsel Eintritt und Austritt behandelt (Terminals, Board, Verlauf). */
  const listeners = new Set<(change: ViewChange) => void>()

  const frameNow = (): Frame => ({
    view: view.value,
    parked: parked.value,
    maximized: maximized.value,
    paneCount
  })

  /** Setzt den neuen Stand, an der einen Stelle; hat sich die Anordnung oder Ansicht geändert, hören die Zuhörer davon. */
  function commit(after: Frame, workspaceHistory?: ViewChange['workspaceHistory']): void {
    const before = frameNow()
    view.value = after.view
    parked.value = after.parked
    maximized.value = after.maximized
    paneCount = after.paneCount
    if (!workspaceHistory && after.view === before.view && after.parked === before.parked) return
    dropStaleJumps()
    const change = {
      before: before.view,
      after: after.view,
      left: leftContents(retainedLayoutOf(before), retainedLayoutOf(after)),
      ...(workspaceHistory && { workspaceHistory })
    }
    for (const listener of [...listeners]) listener(change)
  }

  const run = (steps: readonly Step[]): Frame => steps.reduce(advance, frameNow())

  /**
   * Der eine Weg, die Ansicht zu ändern. Mehrere Schritte gelten als ein
   * Wechsel: Der Verlauf sieht nur das Ergebnis, etwa „zurück zum Raster, dann
   * das Board“. Geht dabei ein Feld mit ungespeicherten Änderungen (Datei oder
   * Canvas), fragt erst sein Wächter; mit „Abbrechen“ bleibt alles (`false`).
   * Sonst wirkt der Wechsel sofort, noch vor dem Ende des Aufrufs.
   * `ask: false` für Wege, die von selbst geschehen (gelöschte Datei, beendete
   * Session, `/clear`): Sie fragen nicht.
   */
  function navigate(
    steps: NavigationStep | readonly NavigationStep[],
    how: { ask?: boolean; valid?: () => boolean } = {}
  ): Promise<boolean> {
    if (how.valid?.() === false) return Promise.resolve(false)
    const list: readonly Step[] = Array.isArray(steps) ? steps : [steps as NavigationStep]
    const before = frameNow()
    const planned = list.reduce(advance, before)
    if (how.ask !== false && list.some(exactRestore)) {
      return confirmWorkspace(
        before,
        planned,
        () => {
          commit(planned)
          restorations.value += 1
        },
        how.valid
      )
    }
    const leaving = leavingOf(retainedLayoutOf(before), retainedLayoutOf(planned))
    if (how.ask === false || !guards.hasUnsaved(leaving)) {
      commit(planned)
      if (list.some(({ type }) => type === 'restore')) restorations.value += 1
      if (before.view !== planned.view && list.some(({ type }) => type === 'move')) paneMoves.value += 1
      return Promise.resolve(true)
    }
    return guards.confirm(leaving).then((allowed) => {
      if (allowed) return navigate(list as readonly NavigationStep[], { ...how, ask: false })
      return false
    })
  }

  /** Wechselt den Workspace erst, wenn derselbe Plan noch gilt und alle Abgänge bestätigt sind. */
  async function switchWorkspace(target: Layout | undefined, options: WorkspaceSwitch = {}): Promise<boolean> {
    const before = frameNow()
    if (before.view.kind === 'starting') return false
    const after = workspaceFrame(before, target)
    const previous = arrangementOf(before)
    const historyBefore =
      previous && before.view.kind !== 'open' ? { kind: 'open' as const, layout: previous } : before.view
    return confirmWorkspace(
      before,
      after,
      () => {
        options.onCommit?.()
        commit(after, { mode: options.history ?? 'record', before: historyBefore })
        restorations.value += 1
      },
      options.valid
    )
  }

  async function confirmWorkspace(
    before: Frame,
    after: Frame,
    accept: () => void,
    valid?: () => boolean
  ): Promise<boolean> {
    const current = (): boolean =>
      before.view === view.value &&
      before.parked === parked.value &&
      before.maximized === maximized.value &&
      before.paneCount === paneCount &&
      (valid?.() ?? true)
    const leaving = leavingOf(retainedLayoutOf(before), retainedLayoutOf(after))
    if (!current()) return false
    if (guards.hasUnsaved(leaving)) {
      const decisions = await guards.prepare(leaving, current)
      if (!decisions) return false
      for (const decision of decisions) {
        if (!current() || (decision.save && !(await decision.save()))) return false
      }
      if (!current()) return false
      for (const decision of decisions) decision.finish?.()
    }
    accept()
    return true
  }

  /** Meldet einen Zuhörer an, der nach jedem Wechsel läuft; zurück kommt die Abmeldung. */
  function onNavigated(listener: (change: ViewChange) => void): () => void {
    listeners.add(listener)
    return () => listeners.delete(listener)
  }

  /** Zurück zum Raster (app-rahmen/43): Die Anordnung bleibt, wie sie ist; ohne Anordnung geht das Vollbild. */
  function park(): Promise<boolean> {
    return navigate({ type: 'park' })
  }

  /** „Workspace öffnen“: Die behaltene Anordnung kommt unverändert zurück, mit dem zuletzt aktiven Feld. */
  function unpark(): Promise<boolean> {
    return navigate({ type: 'unpark' })
  }

  /** Die Anordnung der offenen Ansicht. */
  const layout = computed(() => layoutOf(view.value))
  const placeFixed = createFixedPlacement(frameNow, (before, after) =>
    confirmWorkspace(before, after, () => commit(after))
  )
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
  /** Statt des ganzen Rasters die Sessions eines Worktrees; `path` `null` heißt Hauptordner (worktree-management/09). */
  const worktree = computed(() => (view.value.kind === 'worktree' ? { path: view.value.path } : undefined))
  /** Features oder Board, auch unter einem Vollbild. */
  const workflowView = computed(() => viaOf(view.value)?.kind)
  /** Das geöffnete Epic (workflow-board/49): in der Übersicht seine Seite, im Board der Rückweg dorthin. */
  const epic = computed(() => viaOf(view.value)?.epic)

  /** Was das Feld zeigt. */
  function contentOf(pane: PaneId | undefined): Content | undefined {
    return pane === undefined || !layout.value ? undefined : paneById(layout.value, pane)?.content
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
    commit(run([{ type: 'reshape', change }]))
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
    if (arrangement.value?.fixed)
      return placeFixed({
        content,
        label: content.kind === 'file' ? content.path : m().environment.split.openBeside
      }).then((pane) => pane !== undefined)
    return navigate([{ type: 'unpark' }, { type: 'open', content, edge: side() }])
  }

  function showDetail(content: Content): Promise<boolean> {
    return navigate({ type: 'detail', content })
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
   * wenn es sie schon zeigt; jeder Aufruf ist ein neuer Sprung.
   */
  async function showFile(path: string, target?: LineTarget): Promise<void> {
    const shown = await open({ kind: 'file', path })
    if (!shown || !target) return
    const pane = activeFile.value === path ? activePane.value : paneOfFile(path)
    if (pane !== undefined) jumps.value = new Map(jumps.value).set(pane, { ...target, path })
  }

  /** Der Sprung, der im Feld auf seine Vorschau wartet. */
  function jumpOf(pane: PaneId): Jump | undefined {
    return jumps.value.get(pane)
  }

  /**
   * Sprünge, deren Feld gegangen ist oder eine andere Datei zeigt, verfallen:
   * Sonst spränge die Datei später, wieder geladen, zu einer alten Zeile.
   */
  function dropStaleJumps(): void {
    if (!jumps.value.size) return
    const shown = new Map(retainedPanes.value.map(({ id, content }) => [id, content]))
    const kept = [...jumps.value].filter(([pane, { path }]) => {
      const content = shown.get(pane)
      return content?.kind === 'file' && content.path === path
    })
    if (kept.length < jumps.value.size) jumps.value = new Map(kept)
  }

  /** Die Vorschau hat den Sprung ausgeführt oder verworfen: Er gilt nur einmal. */
  function takeJump(pane: PaneId, jump: Jump): void {
    if (jumps.value.get(pane) !== jump) return
    const rest = new Map(jumps.value)
    rest.delete(pane)
    jumps.value = rest
  }

  /**
   * „Rechts daneben öffnen“ und „Darunter öffnen“: die Datei im neuen Feld neben
   * dem aktiven, ohne zu ziehen (U20). Zeigt der Hauptbereich nichts, öffnet sie
   * sich dort.
   */
  function showFileBeside(path: string, edge: Edge = 'right'): void {
    if (arrangement.value?.fixed) {
      void placeFixed({
        content: { kind: 'file', path },
        label: path,
        target: { pane: activePane.value ?? 'root', edge }
      })
      return
    }
    if (detail.value) return void navigate({ type: 'split', edge, content: { kind: 'file', path } })
    if (!arrangement.value) return void showFile(path)
    void navigate([{ type: 'unpark' }, { type: 'split', edge, content: { kind: 'file', path } }])
  }

  /**
   * Ein neues Feld an der Seite `edge` des Feldes `pane` oder, mit `'root'`, am
   * äußeren Rand, mit `content` oder leer (terminal/56). Es wird aktiv. Gibt
   * seine ID, oder `undefined`, wenn keins entstand (kein solches Feld, keine
   * offene Anordnung, oder `content` stand schon in einem Feld).
   */
  function splitAt(target: DropTarget, content?: Content): PaneId | undefined {
    const before = new Set(panes.value.map(({ id }) => id))
    if (target.pane === 'root') void navigate({ type: 'splitRoot', edge: target.edge, content })
    else void navigate({ type: 'split', pane: target.pane, edge: target.edge, content })
    const pane = activePane.value
    return pane !== undefined && !before.has(pane) ? pane : undefined
  }

  /** Teilt ein Feld aus seinem Menü oder per Kürzel; beim Detail prüft die feste Anordnung den Platz. */
  function splitPane(edge: 'right' | 'bottom', pane = activePane.value): void {
    if (pane === undefined) return
    if (detail.value?.id === pane && arrangement.value?.fixed) {
      const words = m().environment.pane
      void placeFixed({ label: edge === 'right' ? words.splitRight : words.splitDown, target: { pane, edge } })
      return
    }
    void navigate({ type: 'split', pane, edge })
  }

  /** Loslassen einer Datei in einer Randzone: im neuen Feld an dieser Seite. */
  function showFileAt(target: DropTarget, path: string): void {
    splitAt(target, { kind: 'file', path })
  }

  /** Eine Auswahl aus einem freien Feld darf nur dieses Feld befüllen. */
  function fillPane(pane: PaneId, content: Content): void {
    const now = arrangement.value
    if (!now) return
    const slot = paneById(now, pane)
    if (!slot || slot.content || slot.locked) return
    const existing = paneShowing(now, content)
    if (existing) return void navigate([{ type: 'unpark' }, { type: 'activate', pane: existing.id }])
    void navigate([{ type: 'unpark' }, { type: 'replace', pane, content }, { type: 'activate', pane }])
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
    if (!current?.fixed && !current?.durable) return false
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

  /** Etwas schwebt über einer Randzone, oder mit `undefined` nicht mehr. */
  function hover(target: DropTarget | undefined): void {
    hovering.value = target
  }

  return {
    /** Nur zum Lesen: Ändern geht über `navigate` oder `switchWorkspace`. */
    view: computed(() => view.value),
    navigate,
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
    workflowView,
    epic,
    /** Nur zum Lesen: Ändern geht über `hover`. */
    hovering: computed(() => hovering.value),
    contentOf,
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
    showFile,
    jumpOf,
    takeJump,
    showFileBeside,
    showFileAt,
    placeFixed,
    fillPane,
    splitAt,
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
