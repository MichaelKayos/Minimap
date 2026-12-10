import { defineStore } from 'pinia'
import { computed, ref, watch } from 'vue'
import type { SidebarTab } from '../../../shared/contract/app'
import { DEFAULT_WIDTH, MAX_ABS_WIDTH, MIN_WIDTH, shownWidth } from '../frame/sidebar-width'
import { useDomEvent } from '../composables/use-dom-event'
import { followOnce } from '../composables/use-followers'
import { useSettingsStore } from './settings'

/** Wartezeit, bis Tastenschritte gespeichert werden. */
const SAVE_DELAY_MS = 400

/**
 * Die Breite der Seitenleiste und ob sie im breiten Fenster eingeklappt ist
 * (app-rahmen/31): beides gemerkt in den Einstellungen, die Breite gezeigt nach Fensterbreite.
 */
export const useSidebarStore = defineStore('sidebar', () => {
  const settings = useSettingsStore()
  /** Die gewählte Breite; das schmale Fenster kürzt nur, was `shown` liefert. Beim Ziehen noch nicht gemerkt. */
  const width = ref(DEFAULT_WIDTH)
  /** Eingeklappt im breiten Fenster; im schmalen gilt stattdessen die Schublade (`drawer.ts`). */
  const collapsed = computed(() => settings.values.sidebarCollapsed)
  const windowWidth = ref(window.innerWidth)
  /** Der gewählte Reiter je Ordner; was der Nutzer nicht gewählt hat, ist der Explorer. */
  const tabs = computed(() => settings.values.sidebarTabs)
  const shown = computed(() => shownWidth(width.value, windowWidth.value))
  let timer: ReturnType<typeof setTimeout> | undefined

  const clamp = (px: number): number => Math.min(MAX_ABS_WIDTH, Math.max(MIN_WIDTH, Math.round(px)))
  // Die gemerkte Breite, auch aus anderen Fenstern; beim Ziehen gilt bis zum Loslassen die Vorschau.
  watch(
    () => settings.values.sidebarWidth,
    (next) => {
      if (next !== null) width.value = clamp(next)
    }
  )

  /** Folgt der Breite des Fensters; mit dem Besitzer meldet sich der Zuhörer ab (technik/179). */
  const follow = followOnce(() => {
    windowWidth.value = window.innerWidth
    useDomEvent('window', 'resize', () => (windowWidth.value = window.innerWidth))
    return []
  })

  /** Der Reiter eines Ordners; `sessions` nur, wenn es gemerkt ist. */
  function tabOf(folder: string): SidebarTab {
    return tabs.value[folder] === 'sessions' ? 'sessions' : 'explorer'
  }

  /** Merkt den Reiter eines Ordners sofort, auch über einen Neustart. */
  function setTab(folder: string, tab: SidebarTab): void {
    settings.set('sidebarTabs', { ...tabs.value, [folder]: tab })
  }

  /** Zeigt die Breite, ohne sie zu merken: beim Ziehen. */
  function preview(px: number): void {
    width.value = clamp(px)
  }

  /** Merkt die Breite sofort. */
  function save(px: number): void {
    clearTimeout(timer)
    timer = undefined
    width.value = clamp(px)
    settings.set('sidebarWidth', width.value)
  }

  /** Merkt die Breite etwas später, für Tastenschritte hintereinander. */
  function saveSoon(px: number): void {
    preview(px)
    clearTimeout(timer)
    timer = setTimeout(() => save(width.value), SAVE_DELAY_MS)
  }

  /** Klappt die Seitenleiste ein oder aus und merkt es. */
  function setCollapsed(next: boolean): void {
    settings.set('sidebarCollapsed', next)
  }

  return { width, collapsed, setCollapsed, tabOf, setTab, windowWidth, shown, follow, preview, save, saveSoon }
})
