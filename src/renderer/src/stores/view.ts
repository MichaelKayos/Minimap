import { defineStore } from 'pinia'
import { computed, shallowRef } from 'vue'
import type { SessionId } from '../../../shared/brands'
import type { StoredTabs } from '../../../shared/contract/stored-tabs'
import type { PaneId } from '../../../shared/pane'
import { paneById, panes as panesOf, type Content } from '../frame/layout'
import { fileOf, readingOf, terminalOf } from '../frame/content-queries'
import { arrangementOf } from '../frame/main-view'
import { pageOf, pluginPageRuns, type PageFacts, type ReleaseList, type SimplePage } from '../frame/pages'
import { withRememberedTabs, type RememberedFacts } from '../frame/tab-memory'
import { frontView } from '../frame/tabs'
import type { View } from '../frame/view-history'
import { activePaneOf, layoutOf, viaOf } from '../frame/view-reducer'
import { createViewTransitions, type NavigateHow } from '../frame/view-transitions'
import { overviewWorktreeOf, worktreeHereOf } from '../frame/worktree-here'
import { useNavigationGuards } from './leave-guards'
import { usePluginRegisterStore } from './plugin-register'
import { useViewFrameStore } from './view-frame'

export type { NavigateHow } from '../frame/view-transitions'
export type { ViewChange } from './view-frame'

/**
 * Was der Hauptbereich zeigt (user-interface/02): die eine `View` dieses Fensters.
 * Alles andere liest sie hier ab. `navigate` und `switchWorkspace` planen eine Änderung:
 * erst rechnet der Reducer (`advance` in `main-view.ts`), dann fragen die
 * Wächter, falls ein Feld mit Ungespeichertem geht, dann steht der neue Stand,
 * und zuletzt hören Eintritt und Austritt davon (`onNavigated`). Eine offene
 * Ansicht ist eine Anordnung von Feldern (`layout.ts`).
 *
 * Daneben, je Aufgabe (oberflaechen-architektur/02): `viewTabs` die Tabs, `viewPanes` Felder und Teiler, `viewOpen`
 * das Öffnen von Inhalten und Dateien. Den Stand halten alle vier gemeinsam in `viewFrame`.
 */
export const useViewStore = defineStore('view', () => {
  const frame = useViewFrameStore()
  const view = computed<View>(() => frontView(frame.tabs))

  const { navigate, switchWorkspace } = createViewTransitions({
    frameNow: frame.frameNow,
    commit: frame.commit,
    guards: useNavigationGuards(),
    restored: frame.restored,
    moved: frame.moved
  })

  /** Die Anordnung des vorderen Tabs. */
  const layout = computed(() => layoutOf(view.value))
  /** Die Anordnung des Workspace: im vorderen Workspace-Tab oder im zuletzt benutzten dahinter. */
  const arrangement = computed(() => arrangementOf(frame.frameNow()))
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
  /** Die Ansicht „Releases“ des Feature Backlogs (releases/04): ihre Liste und die Datei des offenen Releases. */
  const releasePlace = computed<{ list: ReleaseList; fileName: string | undefined } | undefined>(() => {
    const via = viaOf(view.value)
    return via?.kind === 'features' && via.releases ? { list: via.releases, fileName: via.release } : undefined
  })
  /**
   * Ob es die Datei eines Releases noch gibt. Das sagt der Bereich (`stores/workflow-navigation.ts`), damit der Rahmen
   * dessen Store nicht kennt; solange niemand antwortet, gilt sie (`PageFacts.releaseExists`).
   */
  const releaseExists = shallowRef<NonNullable<PageFacts['releaseExists']>>(() => true)

  /**
   * Die gemerkten Tabs der Umgebung stehen bereit (`layouts.json`, app-rahmen/95), mit neuen IDs: Zeigt das Fenster
   * noch nur das Raster, ersetzen sie es, sonst kommen sie dahinter (`withRememberedTabs`). Eintritt und Austritt
   * hören davon wie von einem Wechsel, ohne dass die Anordnung als bewusst geändert gilt. `true`: Etwas Gemerktes fiel
   * weg.
   */
  function offerRemembered(stored: StoredTabs, facts: RememberedFacts): boolean {
    const { frame: next, dropped } = withRememberedTabs(frame.frameNow(), stored, facts)
    frame.commit(next, false, false)
    return dropped
  }

  /** Was das Feld zeigt. */
  function contentOf(pane: PaneId | undefined): Content | undefined {
    return pane === undefined || !layout.value ? undefined : paneById(layout.value, pane)?.content
  }

  /**
   * Das Feld des vorderen Tabs mit dem Terminal der Session: wo es gerade gezeigt wird. Wo es sein Zuhause hat, auch
   * in einem Tab dahinter, sagt `paneOfTerminal` (app-rahmen/94).
   */
  function shownPaneOfTerminal(sessionId: SessionId): PaneId | undefined {
    return panes.value.find(({ content }) => terminalOf(content) === sessionId)?.id
  }

  /** Ob das Terminal der Session die Tastatur bekommt: wenn es im aktiven Feld des vorderen Tabs steht. */
  function hasKeys(sessionId: SessionId): boolean {
    return activeTerminal.value === sessionId
  }

  /**
   * Zeigt die Seite einer laufenden Kern-Erweiterung beim Namen (erweiterungen/36, etwa `studio` aus dem Kern) im
   * losen Tab. Läuft die Erweiterung nicht oder fehlt sie, `false`, und nichts ändert sich.
   */
  async function navigatePluginPage(name: string, how: NavigateHow = {}): Promise<boolean> {
    if (!pluginPageRuns(name, usePluginRegisterStore().running)) return false
    return navigate({ type: 'page', kind: name as SimplePage }, how)
  }

  return {
    /** Nur zum Lesen: Ändern geht über `navigate` oder `switchWorkspace`. */
    view: computed(() => view.value),
    navigate,
    navigatePluginPage,
    switchWorkspace,
    onNavigated: frame.onNavigated,
    /** Nur zum Lesen: Ändern geht über `navigate`. */
    restorations: computed(() => frame.restorations),
    paneMoves: computed(() => frame.paneMoves),
    offerRemembered,
    layout,
    arrangement,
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
    releasePlace,
    /** Fragt, was der Bereich mit `answerReleases` angemeldet hat. */
    releaseExists: (fileName: string): boolean => releaseExists.value(fileName),
    answerReleases: (exists: (fileName: string) => boolean): void => void (releaseExists.value = exists),
    contentOf,
    shownPaneOfTerminal,
    hasKeys
  }
})
