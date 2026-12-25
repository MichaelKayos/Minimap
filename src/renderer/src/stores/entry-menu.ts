import { defineStore } from 'pinia'
import { computed, ref, shallowReactive, watch } from 'vue'
import { api } from '../app/api'
import { followOnce } from '../composables/use-followers'
import { paneById } from '../frame/layout'
import { terminalOf } from '../frame/content-queries'
import { titleOf } from '../sessions/status'
import { insertTarget } from '../terminal/insert-target'
import { useDialogsStore } from './dialogs'
import { useSessionsStore } from './sessions'
import { useViewStore } from './view'
import { useViewTabsStore } from './view-tabs'
import { useViewPanesStore } from './view-panes'
import { useViewOpenStore } from './view-open'
import type { SessionId } from '../../../shared/brands'
import { promptReaderOf } from '../../../shared/rename/prompt-screen'
import type { PaneId } from '../../../shared/pane'
import { useImportStore } from './outside-import'
import type { EntryPaneAction } from '../../../shared/entry-menu-commands'

/**
 * Das Menü einer Datei oder eines Ordners und „In Session einfügen“. Aus dem
 * Terminals-Store gezogen (user-interface/02).
 */
/** So lang darf der Name der Session im Menü werden. */
const MAX_MENU_TITLE = 40

/**
 * Ob ein Auftrag im Terminal einer Session steht. `false`: Sie ist kein Ziel mehr. `notEmpty`: Ihr Bildschirm zeigt
 * keine leere Eingabe, etwa einen Entwurf oder eine Rückfrage. In beiden Fällen ist nichts eingefügt.
 */
export type PromptInsertion = boolean | 'notEmpty'

export const useEntryMenuStore = defineStore('entryMenu', () => {
  const imports = useImportStore()
  const originOption = (path: string) => (imports.origins.has(path) ? { imported: true } : {})
  const view = useViewStore()
  const viewOpen = useViewOpenStore()
  const viewTabs = useViewTabsStore()
  const viewPanes = useViewPanesStore()
  const dialogs = useDialogsStore()
  const sessions = useSessionsStore()
  /**
   * Die Terminals, die gerade Eingaben annehmen: im Vollbild, mit laufendem
   * `claude attach`. Nach der ID der Session, wie sie Text einfügen.
   */
  const insertables = shallowReactive(new Map<string, (text: string) => void>())
  /** Die Session, deren Feld zuletzt aktiv war: das Ziel, solange ein Feld mit Datei aktiv ist. */
  const recentSession = ref<string>()
  watch(
    () => view.layout && terminalOf(paneById(view.layout, view.layout.active)?.content),
    (id) => {
      if (id !== undefined) recentSession.value = id
    },
    // Sofort: Wechselt das aktive Feld im selben Zug weiter auf eine Datei, zählt die Session davor.
    { immediate: true, flush: 'sync' }
  )
  /** Die Session, in die „In Session einfügen“ einfügt, falls es eine gibt. */
  const insertTargetId = computed(() => insertTarget(view.layout, new Set(insertables.keys()), recentSession.value))
  /** Fügt Text wie beim Einfügen aus der Zwischenablage ein. `false`: Es gibt kein Ziel mehr. */
  function insertText(text: string): boolean {
    const id = insertTargetId.value
    const insert = id === undefined ? undefined : insertables.get(id)
    if (!insert) return false
    insert(text)
    return true
  }
  const prompts = shallowReactive(new Map<SessionId, (text: string) => PromptInsertion>())
  /** Die Ziele für einen Auftrag; nur wo Minimap die Eingabe des Anbieters erkennt (sessions/94). */
  const handoffTargets = computed(() =>
    (sessions.sessions ?? [])
      .filter(
        (session) =>
          !session.archived &&
          !session.worktreeRemoved &&
          session.status === 'free' &&
          !!promptReaderOf(session.providerId) &&
          prompts.has(session.id)
      )
      .map(({ id }) => ({ id, title: insertTitle(id) }))
  )

  function insertPrompt(id: SessionId, text: string): PromptInsertion {
    return handoffTargets.value.some((item) => item.id === id) && (prompts.get(id)?.(text) ?? false)
  }

  /** Das Terminal der Session nimmt Eingaben an. */
  function setInsertable(
    sessionId: SessionId,
    insert: (text: string) => void,
    prompt?: (text: string) => PromptInsertion
  ): void {
    if (prompt) prompts.set(sessionId, prompt)
    else prompts.delete(sessionId)
    insertables.set(sessionId, insert)
  }
  /** Es nimmt keine mehr an. Nur wenn noch `insert` eingetragen ist, nicht das eines anderen. */
  function clearInsertable(sessionId: SessionId, insert: (text: string) => void): void {
    if (insertables.get(sessionId) !== insert) return
    prompts.delete(sessionId)
    insertables.delete(sessionId)
  }

  /** Das zuletzt gezeigte Menü eines Eintrags, mit dem, was es einfügen würde. */
  let entryMenu:
    | {
        path: string
        mention: string | undefined
        targets: string[]
        sessionFiles: { path: string; mention: string }[]
        pane?: PaneId | undefined
        movePane?: (() => void) | undefined
        moveToTab?: (() => void) | undefined
        reload?: (() => void) | undefined
        restoreCount: number
      }
    | undefined

  /**
   * Das Menü einer Datei oder eines Ordners, aus dem Explorer oder der Kopfzeile
   * der Vorschau. `mention`: was „In Session einfügen“ einfügt; fehlt es, ist
   * der Eintrag aus. `targets`: was „Löschen …“ löscht, ohne Angabe nur der
   * Eintrag (dateien/24). `sessionFiles`: was „Neue Session mit Datei…“
   * erwähnt (`sessionFiles` in `mention.ts`); ohne Angabe oder leer fehlt
   * der Eintrag (session-templates/08 und 10).
   */
  function showEntryMenu(
    path: string,
    mention: string | undefined,
    canOpenBeside: boolean,
    {
      targets = [path],
      sessionFiles = [],
      inPane = false,
      pane,
      movePane,
      moveToTab,
      reload
    }: {
      targets?: string[]
      sessionFiles?: { path: string; mention: string }[]
      inPane?: boolean
      pane?: PaneId | undefined
      movePane?: () => void
      /** „In Tab verschieben …“: nur im Kopfmenü der Vorschau, deren Feld umziehen kann (app-rahmen/100). */
      moveToTab?: () => void
      /** „Neu laden“: nur im Kopfmenü der Vorschau, die die Datei zeigt. */
      reload?: () => void
    } = {}
  ): void {
    entryMenu = {
      path,
      mention,
      targets,
      sessionFiles,
      pane,
      movePane,
      moveToTab,
      reload,
      restoreCount: view.restorations
    }
    const target = insertTargetId.value
    const canInsert = mention !== undefined && target !== undefined
    const paneLayout = movePane && filePaneLayout(path, pane)
    api.explorer.showMenu({
      ...originOption(path),
      path,
      canInsert,
      ...(canInsert && target !== undefined ? { insertTitle: insertTitle(target) } : {}),
      canOpenBeside,
      ...(inPane ? { inPane } : {}),
      ...(reload ? { reload: true } : {}),
      ...(paneLayout && { paneLayout }),
      ...paneOffer(path, pane, !!moveToTab),
      newSession: sessionFiles.length > 0,
      ...(sessionFiles.length > 0 ? { newSessionFiles: sessionFiles.length } : {})
    })
  }

  /** Der Name der Session im Eintrag „In … einfügen“, gekürzt wie im Menü üblich. */
  function insertTitle(id: string): string {
    const title = titleOf(sessions.sessions?.find((session) => session.id === id))
    return title.length > MAX_MENU_TITLE ? `${title.slice(0, MAX_MENU_TITLE - 1)}…` : title
  }

  /**
   * Liest die Dateien selbst aus dem Menü, nicht über `entryMenuTargets`: Die
   * Ziele von „Löschen …“ enthalten auch Ordner (session-templates/10).
   */
  function entryNewSessionChosen(path: string): void {
    if (entryMenu?.path !== path || !entryMenu.sessionFiles.length) return
    const files = entryMenu.sessionFiles
    entryMenu = undefined
    dialogs.show({
      kind: 'file-session',
      paths: files.map((file) => file.path),
      mention: files.map((file) => file.mention).join(' ')
    })
  }

  /** Beim Wählen kann das Terminal schon weg sein: dieselbe Prüfung wie beim Ziehen. */
  function entryInsertChosen(path: string): void {
    if (entryMenu?.path !== path || entryMenu.mention === undefined) return
    const { mention } = entryMenu
    entryMenu = undefined
    insertText(`${mention} `)
  }

  /** Was „Löschen …“ im zuletzt gezeigten Menü löscht, falls es das Menü zu `path` war. */
  function entryMenuTargets(path: string): string[] | undefined {
    if (entryMenu?.path !== path) return undefined
    const { targets } = entryMenu
    entryMenu = undefined
    return targets
  }

  /** „Rechts daneben öffnen“ oder „Darunter öffnen“: die Datei im neuen Feld neben dem aktiven. */
  function entryBesideChosen({ path, edge }: { path: string; edge: 'right' | 'bottom' }): void {
    if (entryMenu?.path !== path) return
    entryMenu = undefined
    viewOpen.showFileBeside(path, edge)
  }

  /** „Feld aktivieren“: das Feld der Datei wird aktiv. */
  function entryActivateChosen(path: string): void {
    if (entryMenu?.path !== path) return
    entryMenu = undefined
    void viewOpen.showFile(path)
  }

  /** „In neuem Tab öffnen“: ein fester Tab mit der Datei (app-rahmen/92). */
  function entryNewTabChosen(path: string): void {
    if (entryMenu?.path !== path) return
    entryMenu = undefined
    void viewTabs.openInNewTab({ content: { kind: 'file', path } })
  }

  function entryPaneLockChosen(path: string): void {
    const pane = entryMenu?.path === path ? entryMenu.pane : undefined
    entryMenu = undefined
    if (pane !== undefined && viewTabs.paneOfFile(path) === pane)
      viewPanes.setPaneLocked(pane, !viewPanes.isPaneLocked(pane))
  }

  /** „Neu laden“: Die Vorschau, deren Menü es war, liest ihre Datei neu. */
  function entryReloadChosen(path: string): void {
    const reload = entryMenu?.path === path ? entryMenu.reload : undefined
    entryMenu = undefined
    reload?.()
  }

  /** Sperre und „In Tab verschieben …“ (app-rahmen/100) für das Feld, das die Datei zeigt. */
  function paneOffer(path: string, pane: PaneId | undefined, tab: boolean): { paneLocked?: boolean; paneTab?: true } {
    if (pane === undefined || viewTabs.paneOfFile(path) !== pane) return {}
    return {
      paneLocked: viewPanes.isPaneLocked(pane),
      ...(tab && viewTabs.canMoveToTab(pane) && { paneTab: true as const })
    }
  }

  function filePaneLayout(path: string, pane: PaneId | undefined): 'free' | undefined {
    if (pane === undefined || !view.isSplit || view.view.kind !== 'open' || viewTabs.paneOfFile(path) !== pane) return
    return 'free'
  }

  function entryPaneLayoutChosen({ path, action }: { path: string; action: EntryPaneAction }): void {
    const menu = entryMenu
    if (menu?.path !== path) return
    entryMenu = undefined
    if (menu.restoreCount !== view.restorations) return
    if (action === 'tab') return void (viewTabs.canMoveToTab(menu.pane) && menu.moveToTab?.())
    changePaneLayout(menu, action)
  }

  /** „Feld verschieben …“ und „Felder gleichmäßig verteilen“ aus dem Kopfmenü einer Datei (app-rahmen/45). */
  function changePaneLayout(menu: NonNullable<typeof entryMenu>, action: 'move' | 'balance'): void {
    if (!menu.movePane) return
    const layout = filePaneLayout(menu.path, menu.pane)
    if (action === 'balance' && layout) viewPanes.balancePanes()
    if (action === 'move' && layout === 'free' && !viewPanes.isPaneLocked(menu.pane)) menu.movePane()
  }

  /** Hört auf die Wahl im Menü, solange das Fenster offen ist. */
  const follow = followOnce(() => [
    api.explorer.onImportChosen((path) => {
      imports.options.target = path
      imports.history = false
      void view.navigate({ type: 'page', kind: 'imports' })
    }),
    api.explorer.onOriginChosen((path) => {
      imports.focusRun = imports.origins.get(path)?.id
      imports.history = true
      void view.navigate({ type: 'page', kind: 'imports' })
    }),
    api.explorer.onInsertChosen(entryInsertChosen),
    api.explorer.onBesideChosen(entryBesideChosen),
    api.explorer.onActivateChosen(entryActivateChosen),
    api.explorer.onNewTabChosen(entryNewTabChosen),
    api.explorer.onPaneLockChosen(entryPaneLockChosen),
    api.explorer.onReloadChosen(entryReloadChosen),
    api.explorer.onPaneLayoutChosen(entryPaneLayoutChosen),
    api.explorer.onNewSessionChosen(entryNewSessionChosen)
  ])

  return {
    handoffTargets,
    insertPrompt,
    insertText,
    setInsertable,
    clearInsertable,
    showEntryMenu,
    entryNewSessionChosen,
    entryMenuTargets,
    follow
  }
})
