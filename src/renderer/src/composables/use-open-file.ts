import { nextTick } from 'vue'
import type { PaneId } from '../../../shared/pane'
import { activePaneElement } from '../frame/pane-element'
import type { LineTarget } from '../preview/line-target'
import { useDrawerStore } from '../stores/drawer'
import { useExplorerStore } from '../stores/explorer'
import { useViewStore } from '../stores/view'

/**
 * Eine Datei öffnen wie Cmd+P (Entscheidung 55/10), aus der Dateisuche und
 * aus einem Dateipfad im Terminal: die Datei in ihrem Feld oder daneben, mit
 * `target` an dieser Zeile (terminal/60), dazu im Baum; die Schublade geht zu
 * und die Tastatur in das Feld. Steht der Fokus dort schon (der Sprung setzt
 * ihn in den Editor), bleibt er.
 */
export function useOpenFile(): (path: string, target?: LineTarget, slot?: PaneId) => Promise<void> {
  const mainView = useViewStore()
  const explorer = useExplorerStore()
  const drawer = useDrawerStore()
  return async (path, target, slot) => {
    if (slot !== undefined) {
      if (!(await mainView.fillPane(slot, { kind: 'file', path }))) return
    } else await mainView.showFile(path, target)
    explorer.reveal(path)
    drawer.close()
    await nextTick()
    const pane = activePaneElement(mainView.activePane)
    if (pane?.contains(document.activeElement)) return
    activePaneElement(mainView.activePane, true)?.focus({ preventScroll: true })
  }
}
