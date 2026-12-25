/**
 * Der gemeinsame Stand des Hauptbereichs (oberflaechen-architektur/02): die Tabs, das vergrößerte Feld und der Zähler
 * der Felder, mit der einen Stelle, die ihn setzt (`commit`). Kein Store der Oberfläche: Nur `view`, `viewTabs`,
 * `viewPanes` und `viewOpen` importieren ihn (ESLint, `viewFrame`). Alle anderen lesen und ändern über diese vier.
 */
import { defineStore } from 'pinia'
import { computed, ref, shallowRef } from 'vue'
import { paneIdOf, type PaneId } from '../../../shared/pane'
import type { Content, Layout } from '../frame/layout'
import { leftContents } from '../frame/content-queries'
import { advance, arrangementOf, heldLayoutsOf, type Frame } from '../frame/main-view'
import { frontView, initialTabs, withTabView, type Tabs } from '../frame/tabs'
import type { View } from '../frame/view-history'

/**
 * Was sich im Hauptbereich geändert hat: die Ansicht vorher und nachher und die Inhalte, die das Fenster verlassen
 * haben, also in keinem Tab und unter keinem Overlay mehr stehen (app-rahmen/92).
 */
export interface ViewChange {
  before: View
  after: View
  left: readonly Content[]
  /** Eine bewusst veränderte Anordnung darf einen Teilstand der Wiederherstellung ersetzen. */
  arrangementEdited: boolean
  /** Die Tabs vorher und nachher: Der Verlauf je Tab (app-rahmen/96) unterscheidet so einen Wechsel des Tabs. */
  tabs: { before: Tabs; after: Tabs }
  /** Ein Workspace kam in seinen Tab (`switchWorkspace`): Davor und danach sind Einträge in dessen Verlauf. */
  workspace?: true
}

export const useViewFrameStore = defineStore('viewFrame', () => {
  /** Die Tabs des Fensters (app-rahmen/91); der Hauptbereich zeigt die `View` des vorderen. */
  const tabs = shallowRef<Tabs>(initialTabs())
  /**
   * Das Feld, das den ganzen Hauptbereich füllt (app-rahmen/42). Nur die Oberfläche
   * des Fensters: nicht in `View`, also weder im Verlauf noch in `layouts.json`.
   */
  const maximized = ref<PaneId>()
  /**
   * Zählt jedes Wiederherstellen durch Zurück und Vor (app-rahmen/44): Danach
   * rollt der Hauptbereich das aktive Feld ins Bild, auch wenn es dieselbe ID hat.
   */
  const restorations = ref(0)
  /** Ein verschobenes Feld kommt auch dann ins Bild, wenn es aktiv blieb. */
  const paneMoves = ref(0)
  /** Wie viele Feld-IDs dieses Fensters schon vergeben hat: Keine kommt zweimal. */
  let paneCount = 0
  /** Wer nach jedem Wechsel Eintritt und Austritt behandelt (Terminals, Board, Verlauf). */
  const listeners = new Set<(change: ViewChange) => void>()

  const frameNow = (): Frame => ({ tabs: tabs.value, maximized: maximized.value, paneCount })

  /** Setzt den neuen Stand, an der einen Stelle; hat sich ein Tab oder die Ansicht geändert, hören die Zuhörer davon. */
  function commit(after: Frame, workspace = false, edited = true): void {
    const before = frameNow()
    tabs.value = after.tabs
    maximized.value = after.maximized
    paneCount = after.paneCount
    if (!workspace && after.tabs === before.tabs) return
    const change = {
      before: frontView(before.tabs),
      after: frontView(after.tabs),
      left: leftContents(heldLayoutsOf(before), heldLayoutsOf(after)),
      arrangementEdited: edited && arrangementOf(before) !== arrangementOf(after),
      tabs: { before: before.tabs, after: after.tabs },
      ...(workspace && { workspace: true as const })
    }
    for (const listener of [...listeners]) listener(change)
  }

  /** Meldet einen Zuhörer an, der nach jedem Wechsel läuft; zurück kommt die Abmeldung. */
  function onNavigated(listener: (change: ViewChange) => void): () => void {
    listeners.add(listener)
    return () => listeners.delete(listener)
  }

  /** Die Anordnung des vorderen Tabs ändert sich ohne neues Feld, etwa am Teiler: kein Weg, der fragt. */
  function reshape(change: (layout: Layout) => Layout): void {
    commit(advance(frameNow(), { type: 'reshape', change }))
  }

  /** Ersetzt die Tabs ohne Weg und ohne Meldung, etwa beim Umordnen der Leiste. */
  function setTabs(next: Tabs): void {
    tabs.value = next
  }

  /** Ändert den Tab `id` ohne Weg und ohne Rückfrage, etwa was es nicht mehr gibt. */
  function editTab(id: number, change: (shown: View) => View): void {
    const tab = tabs.value.list.find((one) => one.id === id)
    if (tab) setTabs(withTabView(tabs.value, id, change(tab.view)))
  }

  return {
    tabs: computed(() => tabs.value),
    maximized: computed(() => maximized.value),
    restorations: computed(() => restorations.value),
    paneMoves: computed(() => paneMoves.value),
    frameNow,
    commit,
    onNavigated,
    reshape,
    setTabs,
    editTab,
    /** Eine neue Feld-ID des Fensters. */
    freshPane: (): PaneId => paneIdOf(++paneCount),
    /** Vergrößert das Feld oder stellt mit `undefined` die Anordnung wieder her. */
    maximize: (pane: PaneId | undefined): void => void (maximized.value = pane),
    restored: (): void => void (restorations.value += 1),
    moved: (): void => void (paneMoves.value += 1)
  }
})
