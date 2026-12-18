import { onScopeDispose, watch } from 'vue'
import { useDomEvent } from './use-dom-event'

/** Was beim Wechsel oder Verlassen der Umgebung endet; EnvironmentView reicht die Stores herein. */
interface EnvironmentScopeServices {
  /** Schließt ein geöffnetes Epic. */
  withoutEpic: () => void
  closeSwitcher: () => void
  /** Beendet das Ziehen einer Datei; die Ansicht geht zurück ins Vollbild. */
  dragEnded: () => void
}

/**
 * Was nicht über die Umgebung hinaus bleibt (infrastructure/24): Ein geöffnetes Epic wird nicht in eine
 * andere Umgebung mitgenommen (workflow-board/49), beim Verlassen schließt auch der
 * Workspace-Umschalter. Bricht man ein Ziehen ab oder lässt irgendwo sonst los, endet es; das
 * Ende meldet der Browser an der Quelle, und verschwindet sie, kommt es nicht an. Darum auch am
 * Fenster, und zwar immer: Sonst bliebe das Ziehen hängen, solange keine Randzonen da sind.
 */
export function useEnvironmentScope(path: () => string, services: EnvironmentScopeServices): void {
  useDomEvent('window', 'dragend', () => services.dragEnded())
  useDomEvent('window', 'drop', () => services.dragEnded())
  watch(path, () => services.withoutEpic())
  onScopeDispose(() => {
    services.withoutEpic()
    services.closeSwitcher()
  })
}
