import { watch } from 'vue'
import { visitEndedAt } from '../frame/project-summary'
import { useSettingsStore } from '../stores/settings'
import { useDomEvent } from './use-dom-event'

/** Der Besuch gehört zum Ordnerfenster, auch während Board und Workspace offen sind. */
export function useProjectVisit(path: () => string): void {
  const settings = useSettingsStore()
  let departure: number | undefined
  function leave() {
    departure ??= Date.now()
  }
  function resume() {
    const ended = visitEndedAt(departure, Date.now())
    if (ended !== undefined) settings.setEntry('projectVisits', path(), ended)
    departure = undefined
  }
  function finish(folder: string) {
    settings.setEntry('projectVisits', folder, departure ?? Date.now())
    departure = undefined
  }
  watch(path, (_, previous) => finish(previous))
  useDomEvent('window', 'blur', leave)
  useDomEvent('window', 'focus', resume)
  useDomEvent('window', 'beforeunload', () => finish(path()))
}
