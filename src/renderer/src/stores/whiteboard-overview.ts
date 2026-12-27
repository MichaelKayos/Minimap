/**
 * Suche und Ansicht der Whiteboard-Übersicht (whiteboards/03): Sie stehen hier und nicht in
 * der Seite, damit der gefilterte Ausschnitt nach dem Editor und nach einem Wechsel der
 * Seite wieder da ist. Die Ansicht wählt die Seitenleiste („Alle Whiteboards“, „Ohne
 * Gruppe“ oder eine Gruppe), die Suche die Übersicht; beide gelten, bis die App neu startet.
 * Ebenso die zugeklappten Zweige des Gruppenbaums (whiteboards/04): Zu Beginn ist jeder offen.
 */
import { defineStore } from 'pinia'
import { ref, shallowRef } from 'vue'
import type { OverviewView } from '../whiteboards/overview-filter'

export const useWhiteboardOverviewStore = defineStore('whiteboard-overview', () => {
  const query = ref('')
  const view = ref<OverviewView>('all')
  /** Das Board, aus dem die Übersicht zuletzt in den Editor ging; seine Kachel bekommt beim Zurückkehren den Fokus. */
  const lastOpened = ref<string>()
  /** Die IDs der zugeklappten Gruppen. */
  const collapsed = shallowRef<ReadonlySet<string>>(new Set())

  function search(next: string): void {
    query.value = next
  }

  function show(next: OverviewView): void {
    view.value = next
  }

  function remember(id: string | undefined): void {
    lastOpened.value = id
  }

  function toggle(id: string): void {
    const next = new Set(collapsed.value)
    if (!next.delete(id)) next.add(id)
    collapsed.value = next
  }

  /** Klappt die Zweige auf, damit eine Gruppe sichtbar ist, etwa nach dem Anlegen. */
  function reveal(ids: readonly string[]): void {
    if (!ids.some((id) => collapsed.value.has(id))) return
    collapsed.value = new Set([...collapsed.value].filter((id) => !ids.includes(id)))
  }

  return { query, view, lastOpened, collapsed, search, show, remember, toggle, reveal }
})
