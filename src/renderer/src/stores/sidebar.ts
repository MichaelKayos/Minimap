import { defineStore } from 'pinia'
import { computed, ref } from 'vue'
import { api } from '../app/api'
import type { SidebarTab } from '../../../shared/contract/app'
import { reportError } from '../report-error'
import { DEFAULT_WIDTH, MAX_ABS_WIDTH, MIN_WIDTH, shownWidth } from '../sidebar-width'

/** Wartezeit, bis Tastenschritte gespeichert werden. */
const SAVE_DELAY_MS = 400

/**
 * Die Breite der Seitenleiste und ob sie im breiten Fenster eingeklappt ist
 * (app-rahmen/31): beides gemerkt im Hauptprozess, die Breite gezeigt nach Fensterbreite.
 */
export const useSidebarStore = defineStore('sidebar', () => {
  /** Die gewählte Breite; das schmale Fenster kürzt nur, was `shown` liefert. */
  const width = ref(DEFAULT_WIDTH)
  /** Eingeklappt im breiten Fenster; im schmalen gilt stattdessen die Schublade (`drawer.ts`). */
  const collapsed = ref(false)
  const windowWidth = ref(window.innerWidth)
  /** Der gewählte Reiter je Ordner; was der Nutzer nicht gewählt hat, ist der Explorer. */
  const tabs = ref<Record<string, SidebarTab>>({})
  const shown = computed(() => shownWidth(width.value, windowWidth.value))
  let following = false
  let timer: ReturnType<typeof setTimeout> | undefined

  const clamp = (px: number): number => Math.min(MAX_ABS_WIDTH, Math.max(MIN_WIDTH, Math.round(px)))

  /** Lädt die gemerkte Breite und den gemerkten Stand und folgt Änderungen, auch aus anderen Fenstern. */
  function follow(): void {
    if (following) return
    following = true
    window.addEventListener('resize', () => (windowWidth.value = window.innerWidth))
    // Erst anmelden, dann fragen: So geht keine Änderung verloren.
    let reported = false
    api.app.onSidebarWidthChanged((next) => {
      reported = true
      width.value = clamp(next)
    })
    api.app
      .sidebarWidth()
      .then((stored) => {
        if (!reported && stored !== null) width.value = clamp(stored)
      })
      .catch((error: unknown) => reportError('Breite der Seitenleiste lesen', error))
    let collapsedReported = false
    api.app.onSidebarCollapsedChanged((next) => {
      collapsedReported = true
      collapsed.value = next
    })
    api.app
      .sidebarCollapsed()
      .then((stored) => {
        if (!collapsedReported) collapsed.value = stored === true
      })
      .catch((error: unknown) => reportError('Zustand der Seitenleiste lesen', error))
    // Was der Nutzer schon gewählt hat, gilt vor dem Gemerkten.
    api.app
      .sidebarTabs()
      .then((stored) => {
        tabs.value = { ...stored, ...tabs.value }
      })
      .catch((error: unknown) => reportError('Reiter der Seitenleiste lesen', error))
  }

  /** Der Reiter eines Ordners; `sessions` nur, wenn es gemerkt ist. */
  function tabOf(folder: string): SidebarTab {
    return tabs.value[folder] === 'sessions' ? 'sessions' : 'explorer'
  }

  /** Merkt den Reiter eines Ordners sofort, auch über einen Neustart. */
  function setTab(folder: string, tab: SidebarTab): void {
    tabs.value = { ...tabs.value, [folder]: tab }
    api.app.setSidebarTab({ folder, tab })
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
    api.app.setSidebarWidth(width.value)
  }

  /** Merkt die Breite etwas später, für Tastenschritte hintereinander. */
  function saveSoon(px: number): void {
    preview(px)
    clearTimeout(timer)
    timer = setTimeout(() => save(width.value), SAVE_DELAY_MS)
  }

  /** Klappt die Seitenleiste ein oder aus und merkt es. */
  function setCollapsed(next: boolean): void {
    collapsed.value = next
    api.app.setSidebarCollapsed(next)
  }

  return { width, collapsed, setCollapsed, tabOf, setTab, windowWidth, shown, follow, preview, save, saveSoon }
})
