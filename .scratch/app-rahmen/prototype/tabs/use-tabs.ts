/**
 * Die Tabs am echten View-Store (app-rahmen/92 bis 94 im Kleinen): Ein Tab nach vorn heißt `navigate` mit `restore`
 * auf seine `View`, wie Zurück und Vor. Was die App selbst öffnet (Ribbon, Seitenleiste, Kachel, Explorer), kommt über
 * `onNavigated` und wird nach Entscheidung 5 verteilt: Workspace-Tabs bleiben, Seiten und einzelne Inhalte gehen in den
 * losen Tab, und was schon ein Zuhause hat, bringt dessen Tab nach vorn. Beim Bau übernimmt das der Store selbst.
 */
import { computed, ref } from 'vue'
import { close as closePane, panes, type Layout } from '@src/renderer/src/frame/layout'
import type { View } from '@src/renderer/src/frame/view-history'
import { contentsOf, viewKey } from '@src/renderer/src/frame/view-history'
import { useSessionsStore } from '@src/renderer/src/stores/sessions'
import { useViewStore, type ViewChange } from '@src/renderer/src/stores/view'
import { useViewPanesStore } from '@src/renderer/src/stores/view-panes'
import { useViewTabsStore } from '@src/renderer/src/stores/view-tabs'
import * as model from './tabs'
import type { Tab, Tabs } from './tabs'

const tabs = ref<Tabs>({ list: [], active: 0, next: 1 })
const announcement = ref('')
let applying = 0

export function useTabs() {
  const view = useViewStore()
  const sessions = useSessionsStore()

  const active = computed(() => model.activeTab(tabs.value))

  /** Sessions eines Tabs, die dich brauchen. */
  function needsYou(tab: Tab): number {
    const ids = new Set(model.sessionsOf(tab))
    return (sessions.sessions ?? []).filter((s) => ids.has(s.id) && s.status === 'needs-you').length
  }

  /** `false`, wenn ein Wächter den Wechsel abgelehnt hat (etwa „Abbrechen“ bei ungespeicherter Datei). */
  async function restore(target: View): Promise<boolean> {
    if (viewKey(target) === viewKey(view.view)) return true
    applying++
    try {
      return (await view.navigate({ type: 'restore', view: target })) !== false
    } finally {
      applying--
    }
  }

  /** Bringt einen Tab nach vorn; der vordere merkt sich vorher seinen Stand (aktives Feld, Anteile). */
  async function show(id: number, capture = true): Promise<void> {
    const leaving = active.value
    if (capture && leaving && leaving.id !== id) tabs.value = model.withView(tabs.value, leaving.id, view.view)
    const target = tabs.value.list.find((tab) => tab.id === id)
    if (!target) return
    tabs.value = { ...tabs.value, active: id }
    if (!(await restore(target.view)) && leaving) tabs.value = { ...tabs.value, active: leaving.id }
  }

  /** Bringt den Tab nach vorn, in dem ein Inhalt der Ansicht schon steht, und macht dort sein Feld aktiv. */
  async function showHome(home: Tab, wanted: View, content = contentsOf(wanted)[0]): Promise<void> {
    await show(home.id, false)
    if (!content) return
    const pane =
      content.kind === 'session' ? useViewTabsStore().paneOfSession(content.id) : content.kind === 'file' ? useViewTabsStore().paneOfFile(content.path) : undefined
    if (pane) useViewPanesStore().activate(pane)
  }

  /** Die Anordnung ohne die Felder, deren Inhalt schon in einem anderen Tab steht. */
  function withoutOthers(target: View, except: number): View {
    if (target.kind !== 'open') return target
    const elsewhere = new Set(
      tabs.value.list.filter(({ id }) => id !== except).flatMap((tab) => contentsOf(tab.view).map(model.contentKey))
    )
    let layout: Layout | undefined = target.layout
    for (const pane of panes(target.layout))
      if (layout && pane.content && elsewhere.has(model.contentKey(pane.content))) layout = closePane(layout, pane.id)
    return layout && layout !== target.layout ? { ...target, layout } : target
  }

  function route({ before, after }: ViewChange): void {
    if (applying || !tabs.value.list.length) return
    const current = active.value
    const isLayout = after.kind === 'open'
    if (current.kind === 'workspace') {
      if (isLayout) {
        // Zurück und Vor laufen im Clickdummy noch über alle Tabs (96 nicht gezeigt): Zeigt der Schritt die Anordnung
        // eines anderen Workspace-Tabs, kommt dieser nach vorn, statt sie in den vorderen zu schreiben.
        const shown = model.workspaceShowing(tabs.value, after)
        if (shown && shown.id !== current.id) {
          tabs.value = { ...model.withView(tabs.value, current.id, before), active: shown.id }
          return
        }
        // Ein Zuhause: Kommt ins Feld, was schon in einem anderen Tab steht (leeres Feld füllen, an den Rand ziehen),
        // bleibt der vordere Tab, wie er war, und der andere kommt nach vorn.
        const known = new Set(contentsOf(before).map(model.contentKey))
        const added = contentsOf(after).find((content) => !known.has(model.contentKey(content)))
        const elsewhere = added && model.homeOfContent(tabs.value, added, current.id)
        if (added && elsewhere) {
          tabs.value = model.withView(tabs.value, current.id, before)
          setTimeout(() => void showHome(elsewhere, after, added))
          return
        }
        tabs.value = model.withView(tabs.value, current.id, after)
        return
      }
      const home = model.homeOf(tabs.value, after)
      tabs.value = model.withView(tabs.value, current.id, before)
      if (home) void showHome(home, after)
      else tabs.value = model.openLoose(tabs.value, after)
      return
    }
    if (isLayout) {
      const shown = model.workspaceShowing(tabs.value, after)
      if (shown && shown.id !== current.id) {
        tabs.value = { ...model.withView(tabs.value, current.id, before), active: shown.id }
        return
      }
      // Teilen im losen oder festen Tab macht ihn zum Workspace-Tab. Die App legt dabei heute die behaltene Anordnung
      // dazu (`arrangeFromDetail`); mit Tabs bleibt nur, was in keinem anderen Tab steht.
      const own = withoutOthers(after, current.id)
      tabs.value = model.withView(model.keep(tabs.value, current.id, true), current.id, own)
      // Erst nach dem laufenden Wechsel: Ein `navigate` in `onNavigated` ginge im Commit davor unter.
      if (own !== after) setTimeout(() => void restore(own))
      return
    }
    const home = model.homeOf(tabs.value, after, current.id)
    if (home) {
      tabs.value = model.withView(tabs.value, current.id, before)
      if (home.view.kind === 'open') void showHome(home, after)
      else tabs.value = { ...tabs.value, active: home.id }
      return
    }
    if (current.kind === 'kept') {
      tabs.value = model.openLoose(model.withView(tabs.value, current.id, before), after)
      return
    }
    tabs.value = model.withView(tabs.value, current.id, after)
  }

  async function close(id: number): Promise<void> {
    const wasActive = tabs.value.active === id
    tabs.value = model.close(tabs.value, id)
    if (wasActive) await restore(active.value.view)
  }

  async function closeOthers(id: number): Promise<void> {
    await show(id)
    tabs.value = model.closeOthers(tabs.value, id)
  }

  async function newWorkspace(): Promise<void> {
    tabs.value = model.withView(tabs.value, active.value.id, view.view)
    const id = `p-neu-${tabs.value.next}`
    const layout = { root: { kind: 'pane' as const, id }, active: id }
    tabs.value = model.openWorkspace(tabs.value, { kind: 'open', layout })
    await restore(active.value.view)
  }

  function keep(id: number): void {
    tabs.value = model.keep(tabs.value, id)
  }

  function rename(id: number, name: string): void {
    if (name.trim()) tabs.value = model.rename(tabs.value, id, name.trim())
  }

  function moveTo(id: number, to: number): void {
    tabs.value = model.moveTo(tabs.value, id, to)
  }

  async function load(next: Tabs): Promise<void> {
    tabs.value = next
    await restore(active.value.view)
  }

  return {
    tabs: computed(() => tabs.value),
    active,
    announcement,
    needsYou,
    show,
    route,
    close,
    closeOthers,
    newWorkspace,
    keep,
    rename,
    moveTo,
    load
  }
}
