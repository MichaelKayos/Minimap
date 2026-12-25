/**
 * Die Tabs des Hauptbereichs (app-rahmen/92, oberflaechen-architektur/02): was die Leiste liest (`tabList`, der vordere
 * Tab, die montierten Tabs) und auslöst (öffnen, behalten, nach vorn, schließen), dazu wo ein Inhalt sein Zuhause hat,
 * über alle Tabs (app-rahmen/94).
 */
import { defineStore } from 'pinia'
import { computed } from 'vue'
import type { SessionId } from '../../../shared/brands'
import type { PaneId } from '../../../shared/pane'
import { paneById, panes as panesOf, single } from '../frame/layout'
import { refresh, type Resolve } from '../frame/layout-memory'
import type { Content, Layout } from '../frame/layout'
import { terminalOf } from '../frame/content-queries'
import type { TabTarget } from '../frame/main-view'
import { paneShowing } from '../frame/pane-showing'
import { canMoveToTab, moveTargetsOf } from '../frame/tab-move'
import { frontTab, heldLayouts, linkWorkspace, moveTab, retainedTab, tabOfWorkspace, type Tab } from '../frame/tabs'
import { layoutOf } from '../frame/view-reducer'
import { useViewStore } from './view'
import { useViewFrameStore } from './view-frame'

export const useViewTabsStore = defineStore('viewTabs', () => {
  const frame = useViewFrameStore()
  const { navigate } = useViewStore()
  /** Der vordere Tab. */
  const front = computed<Tab | undefined>(() => frontTab(frame.tabs))
  /** Der zuletzt benutzte Workspace-Tab, solange ein anderer vorn steht: Er bleibt dahinter montiert (Entscheidung 20). */
  const retained = computed<Tab | undefined>(() => retainedTab(frame.tabs))
  /** Der Workspace-Tab mit der Anordnung des Workspace: der vordere, sonst der zuletzt benutzte dahinter. */
  const arrangementTab = computed<Tab | undefined>(() =>
    front.value?.kind === 'workspace' ? front.value : retained.value
  )
  /**
   * Die montierten Tabs mit Anordnung (`LayoutArea.vue`): der vordere und der zuletzt benutzte Workspace-Tab
   * dahinter, dieser unsichtbar und ohne Tastatur.
   */
  const mountedTabs = computed(() =>
    [front.value, retained.value].flatMap((tab) => {
      const shown = tab && layoutOf(tab.view)
      return tab && shown ? [{ id: tab.id, layout: shown, front: tab === front.value }] : []
    })
  )
  /** Die Anordnungen aller Tabs, montiert oder nicht, auch die unter einem Overlay (`heldLayouts`). */
  const tabLayouts = computed(() => frame.tabs.list.flatMap(({ view }) => heldLayouts(view)))
  /** Die Felder aller Tabs: Eine Session, Shell oder Datei steht in höchstens einem (ein Zuhause, Entscheidung 3). */
  const tabPanes = computed(() => tabLayouts.value.flatMap(panesOf))

  /**
   * Das Feld, in dem `content` sein Zuhause hat, in irgendeinem Tab des Fensters (app-rahmen/94, wie `paneShowing`).
   * Ob es gerade zu sehen ist, sagt `inFront`.
   */
  function homeOf(content: Content): PaneId | undefined {
    for (const layout of tabLayouts.value) {
      const pane = paneShowing(layout, content)
      if (pane) return pane.id
    }
    return undefined
  }
  /** Ob das Feld im vorderen Tab steht, also gezeigt wird. */
  function inFront(pane: PaneId): boolean {
    const layout = front.value && layoutOf(front.value.view)
    return !!layout && !!paneById(layout, pane)
  }
  /** Die Sessions in einem Feld irgendeines Tabs, als Terminal oder Leseansicht: Sie lassen sich nicht noch einmal öffnen. */
  const sessionsInPanes = computed(
    () => new Set(tabPanes.value.flatMap(({ content }) => (content?.kind === 'session' ? content.id : [])))
  )
  /** Die Dateien in einem Feld irgendeines Tabs. */
  const filesInPanes = computed(
    () => new Set(tabPanes.value.flatMap(({ content }) => (content?.kind === 'file' ? content.path : [])))
  )
  /**
   * Die Tabs für die Leiste: Art, Ansicht (für den Titel), bei Anordnungen die Zahl der Felder und bei Workspace-Tabs
   * der gespeicherte Workspace oder die Zahl des unbenannten (app-rahmen/93).
   */
  const tabList = computed(() =>
    frame.tabs.list.map((tab) => ({
      id: tab.id,
      kind: tab.kind,
      view: tab.view,
      panes: tab.view.kind === 'open' ? panesOf(tab.view.layout).length : 0,
      front: tab.id === front.value?.id,
      ...(tab.workspaceId !== undefined && { workspaceId: tab.workspaceId }),
      ...(tab.number !== undefined && { number: tab.number })
    }))
  )

  /**
   * Die Tabs hinter dem vorderen auf dem Stand von heute (`refresh`): Was es nicht mehr gibt, fällt weg. Bleibt
   * nichts, zeigt ein Workspace-Tab ein leeres Feld, ein anderer Tab das Raster.
   */
  function refreshHidden(resolve: Resolve): void {
    for (const tab of frame.tabs.list) {
      if (tab === front.value || tab.view.kind !== 'open') continue
      frame.editTab(tab.id, (shown) => {
        if (shown.kind !== 'open') return shown
        const today = refresh(shown.layout, resolve)
        if (today === shown.layout) return shown
        if (today) return { ...shown, layout: today }
        return tab.kind === 'workspace' ? { kind: 'open', layout: single(frame.freshPane()) } : { kind: 'grid' }
      })
    }
  }

  /** Verknüpft den Workspace-Tab mit einem gespeicherten Workspace oder löst ihn davon; kein Weg, keine Rückfrage. */
  function linkTab(id: number, workspaceId: string | undefined): void {
    frame.setTabs(linkWorkspace(frame.tabs, id, workspaceId))
  }

  /** „Andere Tabs schließen“: Der Tab kommt nach vorn, alle anderen schließen in einem Schritt mit einer Rückfrage. */
  function closeOtherTabs(id: number): Promise<boolean> {
    const others = frame.tabs.list.filter((tab) => tab.id !== id)
    if (!others.length) return Promise.resolve(true)
    return navigate([
      { type: 'front-tab', tab: id },
      ...others.map((tab) => ({ type: 'close-tab' as const, tab: tab.id }))
    ])
  }

  return {
    /** Nur zum Lesen: Die Tabs ändern sich über `navigate` und die Wege darunter (app-rahmen/91, 92). */
    tabs: computed(() => frame.tabs),
    frontTab: front,
    retainedTab: retained,
    arrangementTab,
    tabOfWorkspace: (workspaceId: string): Tab | undefined => tabOfWorkspace(frame.tabs, workspaceId),
    linkTab,
    closeOtherTabs,
    /** „+“ (app-rahmen/93): ein leerer, unbenannter Workspace-Tab rechts neben dem vorderen, vorn. */
    newWorkspaceTab: (): Promise<boolean> => navigate({ type: 'workspace-tab' }),
    /**
     * Ein gespeicherter Workspace als Tab: Ist er offen, kommt sein Tab nach vorn, sonst öffnet er rechts neben dem
     * vorderen mit `layout`. `valid` verwirft einen veralteten Plan.
     */
    openWorkspaceTab: (workspaceId: string, layout: Layout | undefined, valid?: () => boolean): Promise<boolean> =>
      navigate({ type: 'workspace-tab', workspaceId, ...(layout && { layout }) }, valid ? { valid } : {}),
    mountedTabs,
    tabPanes,
    homeOf,
    inFront,
    /** Das Feld mit der Session, als Terminal oder Leseansicht, in irgendeinem Tab (ein Zuhause). */
    paneOfSession: (sessionId: SessionId): PaneId | undefined =>
      homeOf({ kind: 'session', id: sessionId, reading: false }),
    /** Das Feld mit der Datei, relativ zur Umgebung, in irgendeinem Tab. */
    paneOfFile: (path: string): PaneId | undefined => homeOf({ kind: 'file', path }),
    /** Das Feld mit dem Terminal der Session (nicht der Leseansicht), in irgendeinem Tab; gezeigt: `shownPaneOfTerminal`. */
    paneOfTerminal: (sessionId: SessionId): PaneId | undefined =>
      tabPanes.value.find(({ content }) => terminalOf(content) === sessionId)?.id,
    sessionsInPanes,
    filesInPanes,
    tabList,
    refreshHidden,
    /** „In neuem Tab öffnen“, Mod+Klick, Mittelklick: ein fester Tab; steht das Ziel schon in einem Tab, dieser. */
    openInNewTab: (target: TabTarget): Promise<boolean> => navigate({ type: 'open-tab', ...target }),
    /** „Tab behalten“ und Doppelklick: Der lose Tab wird fest. */
    keepTab: (tab: number): Promise<boolean> => navigate({ type: 'keep-tab', tab }),
    /** Mod+Umschalt+Bild auf/ab (app-rahmen/98, 99): verschiebt den Tab an die Stelle `to`; kein Weg, kein Schritt im Verlauf. */
    moveTab: (tab: number, to: number): void => frame.setTabs(moveTab(frame.tabs, tab, to)),
    /** Ob das Feld in einen anderen Tab umziehen kann (app-rahmen/100): Es zeigt etwas; gesperrt bleibt es trotzdem. */
    canMoveToTab: (pane: PaneId | undefined): boolean => pane !== undefined && canMoveToTab(frame.tabs, pane),
    /** Die IDs der Workspace-Tabs, in die das Feld umziehen kann, in der Folge der Leiste. */
    moveTargets: (pane: PaneId): number[] => moveTargetsOf(frame.tabs, pane).map(({ id }) => id),
    /**
     * Ziehen auf einen Tab und „In Tab verschieben …“: Das Feld zieht in den Workspace-Tab `tab` um, ohne `tab` in
     * einen neuen; das Ziel kommt nach vorn. Terminal und Entwurf ziehen mit, nichts fragt.
     */
    moveToTab: (pane: PaneId, tab?: number): Promise<boolean> =>
      navigate(tab === undefined ? { type: 'move-to-tab', pane } : { type: 'move-to-tab', pane, tab }),
    /** Ein Klick auf den Tab bringt ihn nach vorn. */
    showTab: (tab: number): Promise<boolean> => navigate({ type: 'front-tab', tab }),
    /** Schließt den Tab; verlässt dabei eine Datei mit Ungespeichertem ihr Feld, fragt sie vorher. */
    closeTab: (tab: number): Promise<boolean> => navigate({ type: 'close-tab', tab }),
    /**
     * Der Bereich Workspace: Der zuletzt benutzte Workspace-Tab kommt unverändert nach vorn, mit dem zuletzt aktiven
     * Feld; ohne ihn entsteht einer mit einem leeren Feld.
     */
    showWorkspace: (): Promise<boolean> => navigate({ type: 'workspace' })
  }
})
