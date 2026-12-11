import { defineStore } from 'pinia'
import { computed, reactive, ref, watch } from 'vue'
import type { SidebarTab } from '../../../shared/contract/app'
import { DEFAULT_WIDTH, drawerWidth, MAX_ABS_WIDTH, MIN_WIDTH, maxWidthFor, shownWidth } from '../frame/sidebar-width'
import { useDomEvent } from '../composables/use-dom-event'
import { followOnce } from '../composables/use-followers'
import { useDrawerStore } from './drawer'
import { useSettingsStore } from './settings'

/** Wartezeit, bis Tastenschritte gespeichert werden. */
const SAVE_DELAY_MS = 400

/**
 * Die Breite der Seitenleiste und ob sie im breiten Fenster eingeklappt ist
 * (app-rahmen/31): beides gemerkt in den Einstellungen, die Breite gezeigt nach Fensterbreite.
 */
export const useSidebarStore = defineStore('sidebar', () => {
  const settings = useSettingsStore()
  const drawer = useDrawerStore()
  /** Eingeklappt im breiten Fenster; im schmalen gilt stattdessen die Schublade (`drawer.ts`). */
  const collapsed = computed(() => settings.values.sidebarCollapsed)
  const windowWidth = ref(window.innerWidth)
  /** Der gewählte Reiter je Ordner; was der Nutzer nicht gewählt hat, ist der Explorer. */
  const tabs = computed(() => settings.values.sidebarTabs)
  function widthControl(key: 'sidebarWidth' | 'rightSidebarWidth', displayed: (width: number) => number) {
    const width = ref(settings.values[key] ?? DEFAULT_WIDTH)
    const shown = computed(() => displayed(width.value))
    let timer: ReturnType<typeof setTimeout> | undefined

    watch(
      () => settings.values[key],
      (next) => (width.value = next ?? DEFAULT_WIDTH)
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
  const right = reactive(widthControl('rightSidebarWidth', (width) => Math.min(width, rightMax.value)))

  /** Folgt der Breite des Fensters; mit dem Besitzer meldet sich der Zuhörer ab (technik/179). */
  const follow = followOnce(() => {
    windowWidth.value = window.innerWidth
    useDomEvent('window', 'resize', () => (windowWidth.value = window.innerWidth))
    return []
  })

  /** Der Reiter eines Ordners; ohne gemerkten der Explorer. */
  function tabOf(folder: string): SidebarTab {
    return tabs.value[folder] ?? 'explorer'
  }

  /** Merkt den Reiter eines Ordners sofort, auch über einen Neustart. */
  function setTab(folder: string, tab: SidebarTab): void {
    settings.set('sidebarTabs', { ...tabs.value, [folder]: tab })
  }

  /** Klappt die Seitenleiste ein oder aus und merkt es. */
  function setCollapsed(next: boolean): void {
    settings.set('sidebarCollapsed', next)
  }

  return { ...left, right, rightMax, collapsed, setCollapsed, tabOf, setTab, windowWidth, follow }
})
