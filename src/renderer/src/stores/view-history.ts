import { useReadingPositionsStore } from './reading-positions'
import { defineStore } from 'pinia'
import { computed, shallowRef } from 'vue'
import { historyOf, keepTabs, withHistory, type TabHistories, type TabStep } from '../frame/tab-history'
import type { NavigateHow } from '../frame/view-transitions'
import {
  remember,
  restoredReading,
  addJump,
  type ViewHistoryEntry,
  canBack,
  canForward,
  empty,
  exactHistoryView,
  go,
  historyView,
  push,
  pushWorkspace,
  replaceCurrent,
  type History,
  type Resolves,
  type View
} from '../frame/view-history'

/** Was die Umgebung dem Verlauf leiht: zeigen, lesen und prüfen (`use-view-history.ts`). */
export interface ViewHistoryHost {
  /** Ob die Ansicht noch zu zeigen ist (die Session gibt es noch, das Feature auch). */
  resolves: Resolves
  /**
   * Zeigt die Ansicht, so wie es sie heute noch gibt. `true`: Der Wechsel ist
   * durch; `false`: Er kam nicht zustande, etwa nach „Abbrechen“ in der Rückfrage.
   */
  show(view: ViewHistoryEntry, how?: NavigateHow): Promise<boolean>
  /** Die Ansicht, die jetzt zu sehen ist. */
  current(): View | undefined
}

/**
 * Die Verläufe der Ansichten dieses Fensters, einer je Tab (app-rahmen/30, 96). Die Titelzeile
 * (`TitleBar.vue`, in `App.vue`) trägt Zurück und Vor, die Umgebung
 * (`EnvironmentView.vue`) kennt ihre Ansichten: Hier treffen sich beide, wie
 * beim Knopf der Seitenleiste (`drawer.ts`). Zurück und Vor wirken nur im vorderen Tab.
 */
export const useViewHistoryStore = defineStore('viewHistory', () => {
  const positions = useReadingPositionsStore()
  const histories = shallowRef<TabHistories>(new Map())
  /** Der vordere Tab (`tabs.ts`); ein Fenster beginnt mit Tab 0. */
  const front = shallowRef(0)
  const host = shallowRef<ViewHistoryHost>()
  /** Während eines Wechsels per Zurück oder Vor zählt, was dabei sichtbar wird, nicht als neue Ansicht. */
  let restoring: { before: History; tab: number } | undefined

  /** Der Verlauf des vorderen Tabs: Ihn lesen die Knöpfe, ihn gehen Zurück und Vor. */
  const history = computed(() => historyOf(histories.value, front.value))
  const write = (tab: number, next: History): void => {
    histories.value = withHistory(histories.value, tab, next)
  }

  const resolves: Resolves = (view) => host.value?.resolves(view) ?? false
  const hasBack = computed(() => !!host.value && canBack(history.value, resolves))
  const hasForward = computed(() => !!host.value && canForward(history.value, resolves))
  /** Die Ansicht, die Zurück zeigen würde, etwa für den Namen eines Zurück-Links (kosten/06). */
  const previous = computed(() => (host.value ? go(history.value, -1, resolves)?.view : undefined))

  /** Der Verlauf des vorderen Tabs mit der Lesestelle, die er gerade zeigt. */
  function snapshot(): History {
    const now = history.value
    const entry = now.entries[now.index]
    const reading = entry && positions.capture(entry)
    return reading ? remember(now, reading) : now
  }

  /** Vor einem Wechsel des vorderen Tabs behält der bisherige seine Lesestelle; dann steht `tab` vorn. */
  function toFront(tab: number): void {
    if (tab === front.value) return
    if (histories.value.has(front.value)) write(front.value, snapshot())
    front.value = tab
  }

  function jump(): void {
    if (!restoring) write(front.value, addJump(snapshot()))
  }

  /** Der Tab `tab` (sonst der vordere) zeigt vorn eine neue Ansicht: ein Schritt in seinem Verlauf. */
  function record(view: View, tab = front.value): void {
    toFront(tab)
    if (!restoring) write(tab, push(snapshot(), view))
  }

  /**
   * Nur der vordere Tab wechselte, kein Schritt (app-rahmen/96); ein Tab ohne Verlauf beginnt ihn mit `view`, etwa
   * der gemerkte Workspace-Tab beim ersten Öffnen.
   */
  function showTab(tab: number, view?: View): void {
    toFront(tab)
    if (view && !restoring && history.value.index < 0) write(tab, push(empty, view))
  }

  /** Schließen verwirft den Verlauf eines Tabs: Es bleiben die Tabs `open`. */
  function keep(open: readonly number[]): void {
    histories.value = keepTabs(histories.value, open)
  }

  /**
   * Ein Workspace kam in den Tab `tab`: Davor und danach sind Einträge in dessen Verlauf; ohne `before` ist der Tab
   * neu und beginnt mit ihm. Kein anderer Verlauf ändert sich.
   */
  function recordWorkspace(tab: number, before: View | undefined, after: View): void {
    const base = restoring?.tab === tab ? restoring.before : historyOf(histories.value, tab)
    restoring = undefined
    toFront(tab)
    write(tab, before ? pushWorkspace(base, before, after) : push(empty, exactHistoryView(after)))
  }

  /** Ein Wechsel der Tabs (`tabStep`) kommt in den Verlauf des Tabs, den er betrifft. */
  function follow(change: TabStep): void {
    if (change.type === 'workspace') return recordWorkspace(change.tab, change.before, change.after)
    if (change.type === 'record' && change.view) return record(change.view, change.tab)
    showTab(change.tab, change.type === 'front' ? change.view : undefined)
  }

  /** `false`: Es gab keinen Schritt, oder er kam nicht zustande. */
  async function step(direction: -1 | 1, how?: NavigateHow): Promise<boolean> {
    const attached = host.value
    if (!attached || restoring) return false
    const tab = front.value
    const before = snapshot()
    const target = go(before, direction, resolves)
    if (!target) return false
    const pending = { before, tab }
    write(tab, target.history)
    restoring = pending
    let shown = false
    let current: boolean
    try {
      shown = await (how ? attached.show(target.view, how) : attached.show(target.view))
    } finally {
      current = restoring === pending
      if (current) restoring = undefined
    }
    if (!current) return false
    // Der Wechsel kam nicht zustande, etwa weil eine Datei mit Änderungen „Abbrechen“ hörte: alles bleibt.
    if (!shown) {
      write(tab, before)
      return false
    }
    settle(tab, target.view, attached.current(), direction)
    return true
  }

  /** Behalte nur die tatsächlich wiederhergestellten Inhalte und ihre Lesestelle (app-rahmen/44). */
  function settle(tab: number, target: ViewHistoryEntry, now: View | undefined, direction: -1 | 1): void {
    if (!now) return
    const settled = target.kind === 'open' && target.restoreShares ? exactHistoryView(now) : historyView(now)
    if (!settled) return
    const own = historyOf(histories.value, tab)
    const reading = restoredReading(own, settled, direction)
    const entry: ViewHistoryEntry = settled
    if (reading && entry.kind === 'open') {
      positions.restore(reading)
      const positioned: ViewHistoryEntry = { ...entry, reading }
      write(tab, replaceCurrent(own, positioned))
      return
    }
    write(tab, replaceCurrent(own, entry))
  }

  /** Ein Schritt zurück. */
  const back = (how?: NavigateHow): Promise<boolean> => step(-1, how)
  /** Ein Schritt vor. */
  const forward = (): Promise<boolean> => step(1)

  function reset(): void {
    restoring = undefined
    histories.value = new Map()
    front.value = 0
  }

  /** Die Umgebung meldet sich an; sie meldet sich beim Schließen ab, und die Verläufe beginnen neu. */
  function attach(next: ViewHistoryHost): () => void {
    host.value = next
    reset()
    return () => {
      if (host.value !== next) return
      host.value = undefined
      reset()
    }
  }

  return { hasBack, hasForward, previous, jump, record, showTab, keep, follow, recordWorkspace, back, forward, attach }
})
