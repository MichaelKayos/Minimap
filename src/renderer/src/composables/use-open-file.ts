import type { LinkMode } from '../preview/document-link'
import { nextTick } from 'vue'
import type { PaneId } from '../../../shared/pane'
import type { Content } from '../frame/layout'
import { activePaneElement } from '../frame/pane-element'
import type { LineTarget } from '../preview/line-target'
import { useDrawerStore } from '../stores/drawer'
import { useExplorerStore } from '../stores/explorer'
import { useRecentItemsStore } from '../stores/recent-items'
import { useViewHistoryStore } from '../stores/view-history'
import { useViewStore } from '../stores/view'
import { useViewPanesStore } from '../stores/view-panes'
import { useViewOpenStore } from '../stores/view-open'
import { useViewTabsStore } from '../stores/view-tabs'

/**
 * Eine Datei öffnen wie Cmd+P (Entscheidung 55/10), aus der Dateisuche und
 * aus einem Dateipfad im Terminal: die Datei in ihrem Feld oder daneben, mit
 * `target` an dieser Zeile (terminal/60), dazu im Baum; die Schublade geht zu
 * und die Tastatur in das Feld. Steht der Fokus dort schon (der Sprung setzt
 * ihn in den Editor), bleibt er. Mit `fromTerminal` ein Pfad aus der Ausgabe einer Session, im Terminal oder im
 * Gespräch einer nativen Session: Er kommt neben die Session, statt den losen Tab zu ersetzen
 * (`showFileFromTerminal`, Entscheidung 22).
 */
export function useOpenFile(
  how: { fromTerminal?: boolean } = {}
): (path: string, target?: LineTarget, slot?: PaneId, mode?: LinkMode) => Promise<void> {
  const mainView = useViewStore()
  const mainViewOpen = useViewOpenStore()
  const mainViewPanes = useViewPanesStore()
  const stores = { view: mainView, tabs: useViewTabsStore(), panes: mainViewPanes, opener: mainViewOpen }
  const explorer = useExplorerStore()
  const drawer = useDrawerStore()
  const recent = useRecentItemsStore()
  return async (path, target, slot, mode) => {
    if (mode) {
      const withinDocument = mode !== 'background' && mainView.activeFile === path
      const pane = await placeLink(stores, path, mode, slot)
      if (!pane) return
      if (target) mainViewOpen.queueJump(pane, path, { ...target, background: mode === 'background', withinDocument })
      if (mode === 'background') return
    } else if (slot !== undefined) {
      if (!(await mainViewPanes.fillPane(slot, { kind: 'file', path }))) return
      // `showFile` zählt schon von selbst (`use-recent-opens.ts`), das Feld der Wahl nicht.
      recent.note('file', path)
    } else await (how.fromTerminal ? mainViewOpen.showFileFromTerminal : mainViewOpen.showFile)(path, target)
    explorer.reveal(path)
    drawer.close()
    await nextTick()
    const pane = activePaneElement(mainView.activePane)
    if (pane?.contains(document.activeElement)) return
    activePaneElement(mainView.activePane, true)?.focus({ preventScroll: true })
  }
}

/** Die Stores des Hauptbereichs, die ein Link braucht. */
interface ViewStores {
  view: ReturnType<typeof useViewStore>
  tabs: ReturnType<typeof useViewTabsStore>
  panes: ReturnType<typeof useViewPanesStore>
  opener: ReturnType<typeof useViewOpenStore>
}

/**
 * Ein Ziel, das noch kein Feld hat, neben dem aktiven: Im losen Tab teilt es ihn, er wird Workspace-Tab, statt seinen
 * Inhalt zu ersetzen (app-rahmen/92); mit Mittelklick bleibt das aktive Feld aktiv.
 */
async function placeBeside({ view, tabs, panes, opener }: ViewStores, content: Content, mode: LinkMode): Promise<void> {
  const active = view.activePane
  const splits = !!view.layout && tabs.frontTab?.kind === 'loose'
  const beside = splits ? ({ type: 'split', content } as const) : ({ type: 'open', content } as const)
  if (mode === 'background' && active) {
    await view.navigate([
      { ...beside, edge: 'right' },
      { type: 'activate', pane: active }
    ])
  } else if (mode === 'beside' && splits) await view.navigate({ ...beside, edge: panes.side() })
  else await opener.open(content)
}

/** Gemeinsam planen, damit Verlauf und Rückfrage genau einen Wechsel sehen. */
async function placeLink(stores: ViewStores, path: string, mode: LinkMode, source?: PaneId) {
  const { view, tabs, panes } = stores
  const existing = tabs.paneOfFile(path)
  if (existing) {
    if (mode !== 'background' && existing !== view.activePane) {
      useViewHistoryStore().jump()
      panes.activate(existing)
    }
    return existing
  }
  const content = { kind: 'file' as const, path }
  if (mode === 'here' && source && !panes.isPaneLocked(source)) {
    const shown = await view.navigate([
      { type: 'replace', pane: source, content },
      { type: 'activate', pane: source }
    ])
    return shown ? tabs.paneOfFile(path) : undefined
  }
  await placeBeside(stores, { kind: 'file', path }, mode)
  return tabs.paneOfFile(path)
}
