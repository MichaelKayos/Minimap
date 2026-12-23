import { computed } from 'vue'
import { areaRuns, ribbonOrderWith, storedRibbonAreas, type RibbonArea } from '../../../shared/ribbon-areas'
import { isCustomised, orderedAreas, placeArea } from '../frame/ribbon-order'
import { usePluginRegisterStore } from '../stores/plugin-register'
import { useSettingsStore } from '../stores/settings'
import { usePluginStates } from './use-plugin-states'

/**
 * Welche Bereiche das Ribbon zeigt und in welcher Reihenfolge (app-rahmen/77), gemerkt für
 * alle Ordner. Ribbon und Seite Einstellungen lesen und ändern beide hier. „Gehe zu“ und
 * die Kürzel bleiben davon unberührt: Ein ausgeblendeter Bereich lässt sich weiter öffnen. Bereiche einer
 * Erweiterung, die nicht läuft, stehen nirgends (erweiterungen/08); ihr gemerkter Platz bleibt. Bereiche von
 * Nutzer-Erweiterungen kommen aus dem Register (`userAreas`, erweiterungen/29).
 */
export function useRibbonLayout() {
  const settings = useSettingsStore()
  const { running } = usePluginStates()
  const register = usePluginRegisterStore()
  const runs = (area: RibbonArea) => areaRuns(area, running.value, register.userAreas)
  /** Alle mit gemerktem Platz, auch die einer Erweiterung, die nicht läuft: So behalten sie ihn. */
  const all = computed(() => orderedAreas(settings.values.ribbonOrder, register.userAreas))
  const order = computed(() => all.value.filter(runs))
  // Ein ausgeblendetes `worktrees` blendet Arbeitsstände aus, die es abgelöst haben (M15, Ticket 74).
  const hiddenAreas = computed(() => storedRibbonAreas(settings.values.ribbonHidden))
  const isHidden = (area: RibbonArea): boolean => hiddenAreas.value.includes(area)
  const visible = computed(() => order.value.filter((area) => !isHidden(area)))
  const hidden = computed(() => order.value.filter(isHidden))
  const customised = computed(() =>
    isCustomised(order.value, hidden.value, ribbonOrderWith(register.userAreas).filter(runs))
  )

  function setHidden(area: RibbonArea, hide: boolean): void {
    const others = hidden.value.filter((id) => id !== area)
    settings.set('ribbonHidden', hide ? [...others, area] : others)
  }

  /** Setzt den Bereich an eine Lücke der sichtbaren (`placeArea`). */
  function place(area: RibbonArea, slot: number): void {
    const next = placeArea(all.value, visible.value, area, slot)
    if (next) settings.set('ribbonOrder', next)
  }

  function reset(): void {
    settings.set('ribbonOrder', [])
    settings.set('ribbonHidden', [])
  }

  return { order, visible, hidden, customised, isHidden, setHidden, place, reset }
}

export type RibbonLayout = ReturnType<typeof useRibbonLayout>
