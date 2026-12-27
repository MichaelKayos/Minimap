/**
 * Inhalte und Dateien im Hauptbereich öffnen (oberflaechen-architektur/02): allein, daneben, als Overlay oder dort, wo
 * sie schon stehen, dazu der Sprung zur Zeile (terminal/60).
 */
import { defineStore } from 'pinia'
import type { PaneId } from '../../../shared/pane'
import { useFileJumps } from '../composables/use-file-jumps'
import type { DropTarget } from '../frame/edge-drop'
import { panes as panesOf, type Content, type Edge } from '../frame/layout'
import { heldLayoutsOf } from '../frame/main-view'
import type { LineTarget } from '../preview/line-target'
import { useViewStore, type NavigateHow } from './view'
import { useViewFrameStore } from './view-frame'
import { useViewPanesStore } from './view-panes'
import { useViewTabsStore } from './view-tabs'

export const useViewOpenStore = defineStore('viewOpen', () => {
  const frame = useViewFrameStore()
  const view = useViewStore()
  const tabs = useViewTabsStore()
  const panes = useViewPanesStore()
  /**
   * Sprünge zur Zeile je Feld (terminal/60), bis die Vorschau sie ausführt
   * oder verwirft (`takeJump`). Nur die Oberfläche des Augenblicks wie die
   * Schreibmarke: nicht im Inhalt des Feldes und nicht in `View`, also weder
   * im Verlauf noch in `layouts.json`, und kein Wechsel der Ansicht.
   */
  const { queueJump, jumpOf, takeJump, dropStaleJumps } = useFileJumps()
  frame.onNavigated(() => dropStaleJumps(heldLayoutsOf(frame.frameNow()).flatMap(panesOf)))

  /**
   * Öffnet `content` ohne zu ersetzen (terminal/35): Steht ein Workspace-Tab vorn, ein neues Feld rechts neben dem
   * aktiven oder, wenn dort kein Platz ist, darunter (`sideFor`); sonst im losen Tab (Entscheidung 22). Steht es
   * schon in einem Tab, kommt dieser nach vorn.
   */
  function open(content: Content, how: NavigateHow = {}): Promise<boolean> {
    return view.navigate({ type: 'open', content, edge: panes.side() }, how)
  }

  /** `content` allein, im losen Tab (Kachel, Baum, Explorer); steht es schon in einem Tab, kommt dieser nach vorn. */
  function showAlone(content: Content, how: NavigateHow = {}): Promise<boolean> {
    return view.navigate({ type: 'show', content }, how)
  }

  /** Im losen Tab mit dem ganzen Platz; ✕ oder Esc führen dorthin zurück, wo es geöffnet wurde (`openOverlay`). */
  function showOverlay(content: Content): Promise<boolean> {
    return view.navigate({ type: 'overlay', content })
  }

  /** Schließt das Overlay mit dem Feld `pane`; `true`, wenn es offen war (für Esc). */
  function closeOverlay(pane: PaneId): boolean {
    const now = view.view
    if (now.kind !== 'open' || !now.overlay || now.layout.active !== pane) return false
    void view.navigate({ type: 'close-pane', pane: now.layout.active })
    return true
  }

  /**
   * Zeigt die Datei im Hauptbereich (Explorer, Cmd+P, Board): in ihrem Feld, auch in einem Tab dahinter, mit
   * Workspace-Tab vorn in einem neuen (terminal/35), sonst im losen Tab, dessen Inhalt sie ersetzt (Entscheidung 22).
   * Das Versprechen bleibt für Aufrufer, die danach den Fokus setzen. Mit `target` springt das Feld der Datei zu
   * dieser Zeile (terminal/60), auch wenn es sie schon zeigt; jeder Aufruf ist ein neuer Sprung. `true`: Sie steht da.
   */
  async function showFile(path: string, target?: LineTarget, how: NavigateHow = {}): Promise<boolean> {
    const shown = await open({ kind: 'file', path }, how)
    if (shown && target) jumpTo(path, target)
    return shown
  }

  /**
   * Ein Pfad aus der Ausgabe eines Terminals (terminal/59): Zeigt der lose Tab eine Session oder ein Terminal allein,
   * kommt die Datei daneben wie bei „Daneben öffnen“; das Terminal bleibt sichtbar, der Tab wird zum Workspace-Tab.
   * Sonst wie `showFile`.
   */
  async function showFileFromTerminal(path: string, target?: LineTarget): Promise<boolean> {
    const alone = tabs.frontTab?.kind === 'loose' ? view.active?.content : undefined
    if (alone === undefined || alone.kind === 'file') return showFile(path, target)
    const shown = await view.navigate({ type: 'split', edge: panes.side(), content: { kind: 'file', path } })
    if (shown && target) jumpTo(path, target)
    return shown
  }

  /** Das Feld, das die Datei zeigt (zuerst das aktive), springt zu `target`. */
  function jumpTo(path: string, target: LineTarget): void {
    const pane = view.activeFile === path ? view.activePane : tabs.paneOfFile(path)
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
    if (!view.layout && !view.arrangement) return void showFile(path, target)
    const shown = view.navigate({ type: 'split', edge, content })
    if (target) void shown.then((done) => done && jumpTo(path, target))
  }

  /** Loslassen einer Datei in einer Randzone: im neuen Feld an dieser Seite. */
  function showFileAt(target: DropTarget, path: string): void {
    panes.splitAt(target, { kind: 'file', path })
  }

  return {
    open,
    showAlone,
    showOverlay,
    closeOverlay,
    showFile,
    showFileFromTerminal,
    showFileBeside,
    showFileAt,
    queueJump,
    jumpOf,
    takeJump
  }
})
