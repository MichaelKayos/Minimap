import { computed, nextTick, onBeforeUnmount, onMounted, watch } from 'vue'
import { revealAction, ribbonToggleAction, sidebarStyleVars, sidebarToggleAction } from '../frame/sidebar-drawer'
import type { AreaSection } from '../frame/go-commands'
import { closesDrawerOn } from '../frame/workspace-view'
import { useDocumentFocusStore } from '../stores/document-focus'
import { useDragStore } from '../stores/drag'
import { useDrawerStore, type DrawerOpener } from '../stores/drawer'
import { useSidebarStore } from '../stores/sidebar'
import { useWindowKey } from './use-window-key'

/** Was die Schublade an der Seitenleiste (`SidePanel.vue`) aufruft. */
interface SidebarPanel {
  focusCurrent(section?: AreaSection): Promise<void>
}

/**
 * Seitenleiste und Schublade der Umgebung (app-rahmen/51): im schmalen Fenster (bis
 * 760 px) eine Schublade, im breiten eine Spalte, die sich einklappen lässt
 * (app-rahmen/31). Den Knopf trägt die Titelzeile (app-rahmen/28). `focusWorkspace`
 * setzt den Fokus in den Arbeitsbereich, wenn eine Aktion die Schublade mit der Marke
 * schließt (`drawer.close`); ohne Ziel sagt es `false`, und er geht an den Knopf.
 * Im schmalen Fenster bleibt das Ribbon daneben stehen und öffnet die Schublade auch
 * (app-rahmen/68); Escape und der Hintergrund geben den Fokus dann ans Ribbon zurück.
 */
export function useSidebarDrawer(panel: () => SidebarPanel | undefined, focusWorkspace: () => boolean) {
  const drawer = useDrawerStore()
  const focus = useDocumentFocusStore()
  const sidebar = useSidebarStore()
  const layout = matchMedia('(max-width: 760px)')
  drawer.narrow = layout.matches
  drawer.open = false
  const drawerVisible = computed(() => drawer.visible)
  const drag = useDragStore()
  /** Eine Schublade, links oder rechts, ist offen. */
  const anyDrawer = computed(() => drawerVisible.value || drawer.rightDrawerVisible)
  /** Eine offene Schublade sperrt den Arbeitsbereich, außer beim Ziehen aus der Seitenleiste. */
  const drawerBlocksWorkspace = computed(() => anyDrawer.value && !drag.fromSidebar)
  /** Die Statusleiste ist hinter einer Schublade und unter der Auswahl beim Ziehen gesperrt. */
  const statusBarInert = computed(() => anyDrawer.value || drag.pickerBlocks)
  /** Im breiten Fenster eingeklappt: keine Spalte, der Arbeitsbereich hat die volle Breite (app-rahmen/31). */
  const sidebarClosed = computed(() => focus.active || (!drawer.narrow && sidebar.collapsed))
  /** Die Breite der Seitenleiste; die Schublade höchstens bis 24 px vor den Rand. Dazu die Breiten des Ribbons. */
  const sidebarStyle = computed(() =>
    sidebarStyleVars({
      shown: sidebar.shown,
      rightShown: sidebar.right.shown,
      width: sidebar.width,
      windowWidth: sidebar.windowWidth
    })
  )
  /** Wie Spalte und Schublade gerade stehen, für die Entscheidungen aus `frame/sidebar-drawer`. */
  const state = () => ({ narrow: drawer.narrow, collapsed: sidebar.collapsed, visible: drawerVisible.value })
  const inSidebar = (target: unknown): boolean =>
    target instanceof Node && !!document.getElementById('environment-explorer')?.contains(target)

  function closeSidebar(restoreFocus = false): void {
    if (!drawerVisible.value) return
    drawer.open = false
    if (restoreFocus) drawer.focusOpener()
  }

  /**
   * Zeigt die Seitenleiste oder die Schublade. Aus dem Ribbon (`from`) merkt sich die
   * Schublade das Ribbon als Ziel für den Fokus, auch wenn sie schon offen war.
   */
  async function revealSidebar(from?: DrawerOpener): Promise<void> {
    if (focus.exit(false)) await nextTick()
    drawer.closeRightDrawer()
    const action = revealAction(state(), !!from, sidebarClosed.value)
    if (!action) return
    if (action === 'open') drawer.show(from ?? 'toggle')
    else sidebar.setCollapsed(false)
    await nextTick()
  }

  /**
   * Klick im Ribbon auf den gewählten Bereich (Entscheidung 4): im breiten Fenster die
   * Spalte ein- und ausklappen, im schmalen die Schublade schließen oder öffnen; der
   * Fokus bleibt dabei im Ribbon (app-rahmen/68).
   */
  async function toggleFromRibbon(): Promise<void> {
    const action = ribbonToggleAction(state())
    if (action === 'close') return closeSidebar()
    if (action === 'open') return revealSidebar('ribbon')
    sidebar.setCollapsed(action === 'collapse')
  }

  /** Der Fokus in den Baum des gewählten Bereichs, etwa nach Strg+Umschalt+E; mit `sessions` (Strg+Umschalt+S) in den Session-Baum. */
  async function focusPanel(section?: AreaSection): Promise<void> {
    await panel()?.focusCurrent(section)
  }

  /**
   * Der Knopf der Seitenleiste in der Titelzeile (app-rahmen/28) und „Ansicht →
   * Seitenleiste“: im schmalen Fenster die Schublade, im breiten die Spalte.
   */
  async function toggleSidebar(): Promise<void> {
    const exited = focus.exit(false)
    const action = sidebarToggleAction(state(), exited)
    if (action === 'focus-panel') {
      await nextTick()
      return panel()?.focusCurrent()
    }
    if (action === 'collapse' || action === 'expand') {
      sidebar.setCollapsed(action === 'collapse')
      if (sidebar.collapsed) return
      // Wie bei der Schublade gleich in den Baum des gewählten Bereichs.
      await nextTick()
      return panel()?.focusCurrent()
    }
    if (action === 'close') return closeSidebar(true)
    drawer.closeRightDrawer()
    drawer.show('toggle')
    await nextTick()
    if (!drawerVisible.value) return
    // Gleich in den Baum des gewählten Bereichs: Pfeiltasten und Tippen wirken sofort.
    await panel()?.focusCurrent()
  }

  /** Beim Einklappen geht der Fokus aus der Seitenleiste auf den Knopf, auch wenn ein anderes Fenster einklappt. */
  watch(sidebarClosed, (closed) => {
    if (closed && inSidebar(document.activeElement)) drawer.focusToggle()
  })

  // Die Marke aus `drawer.close`: Solange die Schublade offen war, ist der Hauptbereich
  // `inert`; erst nach dem Zeichnen nimmt er den Fokus an. Ein Terminal, das erst
  // anhängt, holt sich die Tastatur selbst; bis dahin bleibt sie am Knopf.
  watch(
    () => drawer.focusWorkspace,
    (wanted) => {
      if (!wanted) return
      drawer.focusWorkspace = false
      void nextTick(() => focusWorkspace() || drawer.focusToggle())
    }
  )

  /** Esc für die Schublade, im Erfassen; unter einem Overlay kommt sie nicht an (`useWindowKey`). */
  useWindowKey(
    (event) => {
      if (!closesDrawerOn(event, drawerVisible.value || drawer.rightDrawerVisible)) return
      event.preventDefault()
      dismissDrawer()
    },
    { capture: true }
  )

  /** Schließt beide Schubladen, etwa vor dem Fokus in den Arbeitsbereich. */
  function closeDrawers(): void {
    drawer.close()
    drawer.closeRightDrawer()
  }

  function dismissDrawer(): void {
    if (drawer.rightDrawerVisible) drawer.closeRightDrawer(true)
    else closeSidebar(true)
  }

  function updateLayout(event: MediaQueryListEvent): void {
    drawer.narrow = event.matches
    if (!event.matches) {
      drawer.open = false
      drawer.closeRightDrawer()
    }
  }
  let stopToggle: (() => void) | undefined
  onMounted(() => {
    stopToggle = drawer.handleToggle(toggleSidebar)
    layout.addEventListener('change', updateLayout)
  })
  onBeforeUnmount(() => {
    stopToggle?.()
    drawer.open = false
    drawer.closeRightDrawer()
    layout.removeEventListener('change', updateLayout)
  })

  return {
    drawerVisible,
    drawerBlocksWorkspace,
    statusBarInert,
    sidebarClosed,
    sidebarStyle,
    dismissDrawer,
    closeDrawers,
    toggleSidebar,
    revealSidebar,
    toggleFromRibbon,
    focusPanel
  }
}
