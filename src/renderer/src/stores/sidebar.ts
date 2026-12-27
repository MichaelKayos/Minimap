import { defineStore } from 'pinia'
import { computed, reactive, ref, watch } from 'vue'
import {
  areaRuns,
  DEFAULT_RIBBON_AREA,
  isRibbonArea,
  ribbonAreaOf,
  type RibbonArea
} from '../../../shared/ribbon-areas'
import { DEFAULT_WIDTH, drawerWidth, MAX_ABS_WIDTH, MIN_WIDTH, maxWidthFor, shownWidth } from '../frame/sidebar-width'
import { useDomEvent } from '../composables/use-dom-event'
import { followOnce } from '../composables/use-followers'
import { usePluginStates } from '../composables/use-plugin-states'
import { leftCollapsed, STUDIO_PAGE, STUDIO_RIGHT_WIDTH, studioFoldsLeft } from '../frame/studio-layout'
import { useDrawerStore } from './drawer'
import { usePluginRegisterStore } from './plugin-register'
import { useSettingsStore } from './settings'
import { useViewStore } from './view'

/** Wartezeit, bis Tastenschritte gespeichert werden. */
const SAVE_DELAY_MS = 400

/**
 * Die Breite der Seitenleiste und ob sie im breiten Fenster eingeklappt ist
 * (app-rahmen/31): beides gemerkt in den Einstellungen, die Breite gezeigt nach Fensterbreite.
 */
export const useSidebarStore = defineStore('sidebar', () => {
  const settings = useSettingsStore()
  const plugins = usePluginStates()
  const register = usePluginRegisterStore()
  const drawer = useDrawerStore()
  const view = useViewStore()
  const windowWidth = ref(window.innerWidth)
  const inStudio = computed(() => view.page === STUDIO_PAGE)
  /** Das Studio klappt die linke Seitenleiste für sich ein (design-studio/16, N6). */
  const studioFolds = computed(() => studioFoldsLeft(inStudio.value, windowWidth.value))
  /** Was der Nutzer dort gewählt hat; gilt nur, solange das Studio einklappt, und wird nie gespeichert. */
  const studioToggled = ref<boolean>()
  watch(studioFolds, () => (studioToggled.value = undefined))
  /** Eingeklappt im breiten Fenster; im schmalen gilt stattdessen die Schublade (`drawer.ts`). */
  const collapsed = computed(() =>
    leftCollapsed(settings.values.sidebarCollapsed, studioFolds.value, studioToggled.value)
  )
  /** Der gewählte Ribbon-Bereich je Ordner (Schlüssel aus der Zeit der Reiter, Entscheidung 14). */
  const areas = computed(() => settings.values.sidebarTabs)
  /** Das Ribbon mit Symbol und Beschriftung, für alle Ordner (app-rahmen/65). */
  const ribbonExpanded = computed(() => settings.values.ribbonExpanded)
  function widthControl(
    key: 'sidebarWidth' | 'rightSidebarWidth',
    displayed: (width: number) => number,
    fallback: () => number = () => DEFAULT_WIDTH
  ) {
    const width = ref(settings.values[key] ?? fallback())
    const shown = computed(() => displayed(width.value))
    let timer: ReturnType<typeof setTimeout> | undefined

    watch(
      () => settings.values[key] ?? fallback(),
      (next) => (width.value = next)
    )

    function preview(px: number): void {
      width.value = Math.min(MAX_ABS_WIDTH, Math.max(MIN_WIDTH, Math.round(px)))
    }

    function save(px: number): void {
      clearTimeout(timer)
      preview(px)
      settings.set(key, width.value)
    }

    function saveSoon(px: number): void {
      preview(px)
      clearTimeout(timer)
      timer = setTimeout(() => save(width.value), SAVE_DELAY_MS)
    }

    return { width, shown, preview, save, saveSoon }
  }

  const left = widthControl('sidebarWidth', (width) => shownWidth(width, windowWidth.value))
  const rightMax = computed(() => {
    if (drawer.narrow) return Math.max(MIN_WIDTH, drawerWidth(MAX_ABS_WIDTH, windowWidth.value))
    const leftWidth = collapsed.value ? 0 : left.shown.value
    // Neben beiden Leisten bleibt Platz für den Arbeitsbereich.
    return Math.max(MIN_WIDTH, Math.min(maxWidthFor(windowWidth.value), windowWidth.value - leftWidth - 320))
  })
  // Im Studio ist die rechte Leiste ohne gemerkte Breite 380 px breit, für den Chat (N6).
  const right = reactive(
    widthControl(
      'rightSidebarWidth',
      (width) => Math.min(width, rightMax.value),
      () => (inStudio.value ? STUDIO_RIGHT_WIDTH : DEFAULT_WIDTH)
    )
  )

  /** Folgt der Breite des Fensters; mit dem Besitzer meldet sich der Zuhörer ab (architecture/100). */
  const follow = followOnce(() => {
    windowWidth.value = window.innerWidth
    useDomEvent('window', 'resize', () => (windowWidth.value = window.innerWidth))
    return []
  })

  /** Der Ribbon-Bereich eines Ordners; ohne gemerkten Workspace (app-rahmen/65), ein gemerktes `sessions` auch. */
  /**
   * Der gemerkte Bereich; gehört er zu einer Erweiterung, die nicht läuft oder fehlt (auch einer entfernten
   * Nutzer-Erweiterung, erweiterungen/29), Workspace (erweiterungen/08).
   */
  function areaOf(folder: string): RibbonArea {
    const stored = areas.value[folder]
    const area = stored ? ribbonAreaOf(stored) : DEFAULT_RIBBON_AREA
    return areaRuns(area, plugins.running.value, register.userAreas) ? area : DEFAULT_RIBBON_AREA
  }

  /**
   * Merkt den Bereich eines Ordners sofort, auch über einen Neustart. Der Kern nennt Bereiche einer Erweiterung nur
   * beim Namen (erweiterungen/36): Gehört er zu keiner laufenden, bleibt alles, wie es ist, und es gibt `false`.
   */
  function setArea(folder: string, area: string): boolean {
    if (!isRibbonArea(area, register.userAreas) || !areaRuns(area, plugins.running.value, register.userAreas))
      return false
    if (areas.value[folder] !== area) settings.setEntry('sidebarTabs', folder, area)
    return true
  }

  /** Klappt das Ribbon auf Symbol und Beschriftung aus oder wieder ein und merkt es. */
  function setRibbonExpanded(next: boolean): void {
    settings.set('ribbonExpanded', next)
  }

  /** Klappt die Seitenleiste ein oder aus und merkt es; im Studio unter 1440 px nur für diesen Aufenthalt. */
  function setCollapsed(next: boolean): void {
    if (studioFolds.value) studioToggled.value = next
    else settings.set('sidebarCollapsed', next)
  }

  return {
    ...left,
    right,
    rightMax,
    collapsed,
    setCollapsed,
    areaOf,
    setArea,
    ribbonExpanded,
    setRibbonExpanded,
    windowWidth,
    follow
  }
})
